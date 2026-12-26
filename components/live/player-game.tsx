"use client";

import Link from "next/link";
import { LocalTime } from "@/components/ui/local-time";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, BarChart3, CalendarClock, Check, Crown, Flame, GraduationCap, Hourglass, Loader2, PartyPopper, Play, Send, Trophy, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button, buttonClasses } from "@/components/ui/button";
import { Stage } from "./stage";
import { SoundToggle } from "./sound-toggle";
import { ANSWER_STYLES, AnswerIcon, optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { friendlyError, isRemovedError } from "@/lib/errors";
import { clearCredentials, loadCredentials, useLiveSync, useQuestionClock, type PlayerCredentials, type PlayerState } from "@/lib/live";
import { Animal } from "@/components/avatar/animal";
import { FestiveGreeting } from "@/components/festive/greeting";
import { buzz, sounds } from "@/lib/sound";
import { CountUp } from "./count-up";
import { TimerRing } from "./timer-ring";
import { PlayerReview } from "./player-review";
import { createClient } from "@/lib/supabase/client";
import { QuestionText } from "@/components/quiz/question-text";
import { Explanation } from "@/components/quiz/explanation";
import { AvatarReaction, PlayerAvatar, avatarLine, waitingLine } from "./avatar";
import { CheerBar } from "./cheers";
import { GiftBox } from "./gift-box";
import { PhoneLobby } from "./phone-lobby";
import { earnsGift, parseLook, saveLook } from "@/lib/outfits";
import { liveBadges } from "@/lib/awards";
import { ConnectionNotice, useConnection } from "./connection-notice";
import { useWakeLock } from "./use-wake-lock";
import { OrderPicker, OrderResult, toggleOrder } from "@/components/quiz/order-picker";
import { MAX_WRITTEN } from "@/lib/written";

function Shell({ children, state, screen, lost = false }: { children: React.ReactNode; state?: PlayerState | null; screen?: string; lost?: boolean }) {
  return (
    <Stage theme={state?.theme}>
      <ConnectionNotice lost={lost} />
      <header className="flex h-16 festive:h-20 festive:pt-5 items-center justify-between px-4">
        <Brand href="/join" light />
        <div className="flex items-center gap-2">
          {state && (
            <>
              {state.avatar && <PlayerAvatar avatar={state.avatar} nickname={state.nickname} size="xs" />}
              <span className="max-w-28 truncate font-display font-semibold text-white">{state.nickname}</span>
              {!state.test_mode && (
                <span className="rounded-xl bg-white px-2.5 py-1 font-display font-bold tabular-nums text-ink shadow-[0_3px_0_0_rgb(0_0_0/0.25)]">
                  {state.score}
                </span>
              )}
            </>
          )}
          <SoundToggle />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-6 pt-2">
        {/* A new screen eases in instead of snapping into place. */}
        <div key={screen} className="flex flex-1 animate-enter flex-col">
          {children}
        </div>
      </main>
    </Stage>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center text-center">{children}</div>;
}

export function PlayerGame({ gameId }: { gameId: string }) {
  const [creds, setCreds] = useState<PlayerCredentials | null | undefined>(undefined);
  const [state, setState] = useState<PlayerState | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [submitting, setSubmitting] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Options picked so far on a "pick all correct answers" question.
  const [picks, setPicks] = useState<number[]>([]);
  // The answer being typed on a written question.
  const [draft, setDraft] = useState("");

  useEffect(() => {
    setCreds(loadCredentials(gameId));
  }, [gameId]);

  // Replies can overtake each other on a slow network: an older one must never
  // put the phone back on the previous screen.
  const requests = useRef({ sent: 0, shown: 0 });
  // The quickest round trip gives the most precise server clock.
  const bestTrip = useRef(Infinity);

  const { lost, report } = useConnection();
  // Not for challenges: those are played alone, over days.
  useWakeLock(!!state && state.mode !== "challenge" && state.status !== "finished");

  const refresh = useCallback(async () => {
    if (!creds) return;
    const request = ++requests.current.sent;
    try {
      const before = Date.now();
      const { data, error } = await createClient().rpc("player_state", { p_player_id: creds.player_id, p_token: creds.token });
      const after = Date.now();
      if (error) throw error;
      report(true);
      const s = data as PlayerState;
      if (after - before <= bestTrip.current) {
        bestTrip.current = after - before;
        setOffset(new Date(s.server_now).getTime() - (before + after) / 2);
      }
      if (request < requests.current.shown) return;
      requests.current.shown = request;
      setState(s);
    } catch (e) {
      if (isRemovedError(e)) {
        clearCredentials(gameId);
        setFatal("Mësuesi të largoi nga kjo lojë.");
      } else report(false);
      // Network hiccups are retried by the next poll.
    }
  }, [creds, gameId, report]);

  const ping = useLiveSync(gameId, refresh, 2000);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Clear per-question messages when the question changes.
  const questionKey = state ? `${state.status}:${state.current_index}${state.revote ? ":2" : ""}` : "";
  useEffect(() => {
    setNotice(null);
    setSubmitting(null);
    setPicks([]);
    setDraft("");
  }, [questionKey]);

  const { remaining, leadIn, ready, elapsedMs } = useQuestionClock(
    state?.question_started_at ?? null,
    state?.time_limit ?? 20,
    state?.status === "question",
    offset,
  );

  // A double-points question shakes the phone as the "×2" lands.
  const doubleBuzzed = useRef("");
  useEffect(() => {
    if (!state || state.status !== "question" || state.question?.points !== 2 || state.question?.type === "poll" || state.test_mode || state.revote) return;
    if (doubleBuzzed.current === questionKey) return;
    doubleBuzzed.current = questionKey;
    window.setTimeout(() => buzz([60, 40, 60, 40, 220]), 550);
  }, [questionKey, state]);

  // The last three seconds tick in the hand of whoever has not answered yet.
  const hurry = state?.status === "question" && ready && leadIn === 0 && !state.my_answer && submitting === null && remaining > 0 && remaining <= 5;
  useEffect(() => {
    if (hurry && remaining <= 3) buzz(25);
  }, [hurry, remaining]);

  // Sounds for the result of each question and the end of the game.
  const lastSound = useRef("");
  useEffect(() => {
    if (!state || questionKey === lastSound.current) return;
    lastSound.current = questionKey;
    if (state.status === "reveal") {
      if (state.question?.type === "poll" || state.results_hidden) return; // nothing right or wrong
      if (state.my_answer?.is_correct) {
        sounds.correct(state.streak ?? 1);
        buzz([35, 60, 35]);
      } else {
        sounds.wrong();
        buzz(160);
      }
    } else if (state.status === "finished" && state.rank <= 3 && !state.test_mode) {
      sounds.fanfare();
    }
  }, [questionKey, state]);

  // How many places the player climbed since the previous result.
  const lastRank = useRef<{ index: number; rank: number } | null>(null);
  const [climbed, setClimbed] = useState(0);
  useEffect(() => {
    if (!state || state.status !== "reveal" || !state.rank) return;
    const prev = lastRank.current;
    if (prev && prev.index === state.current_index) return;
    setClimbed(prev && prev.index < state.current_index ? Math.max(0, prev.rank - state.rank) : 0);
    lastRank.current = { index: state.current_index, rank: state.rank };
  }, [state]);

  const [advancing, setAdvancing] = useState(false);
  async function challengeNext() {
    if (!creds) return;
    setAdvancing(true);
    try {
      const { error } = await createClient().rpc("challenge_next", { p_player_id: creds.player_id, p_token: creds.token });
      if (error) throw error;
      ping();
      await refresh();
    } catch (e) {
      setNotice(friendlyError(e));
    } finally {
      setAdvancing(false);
    }
  }

  // Outfits came with migration 0012, the same one that sends the theme.
  const canDress = state !== null && "theme" in state;
  /** Puts on an outfit: here at once, then for everyone. */
  async function wear(avatar: string) {
    if (!creds) return;
    setState((s) => (s ? { ...s, avatar } : s));
    saveLook(parseLook(avatar));
    const { error } = await createClient().rpc("set_avatar", { p_player_id: creds.player_id, p_token: creds.token, p_avatar: avatar });
    if (error) setNotice(friendlyError(error));
    else ping();
    await refresh();
  }

  /** Send one option, every picked option of a "pick all" question, or a typed answer. */
  async function answer(value: number | number[] | string) {
    if (!creds || !state || submitting !== null || state.my_answer) return;
    if (typeof value === "string" ? !value.trim() : Array.isArray(value) && value.length === 0) return;
    setSubmitting(typeof value === "number" ? value : -1);
    sounds.lock();
    buzz(18);
    try {
      const base = { p_player_id: creds.player_id, p_token: creds.token, p_question_index: state.current_index };
      const picked = typeof value === "number" ? [value] : value;
      const { data, error } =
        typeof picked === "string"
          ? await createClient().rpc("submit_written_answer", { ...base, p_text: picked.trim() })
          : // Always send the list too: only the current submit_answer accepts it,
            // so the call can't clash with an old copy left in the database.
            await createClient().rpc("submit_answer", { ...base, p_option_index: picked[0], p_option_indexes: picked });
      if (error) throw error;
      const res = data as { accepted: boolean; reason?: string };
      if (!res.accepted) {
        setNotice(res.reason === "late" ? "Shumë vonë! Koha mbaroi." : res.reason === "closed" ? "Kjo pyetje është mbyllur." : null);
      }
      ping();
      await refresh();
    } catch (e) {
      setNotice(friendlyError(e));
    } finally {
      setSubmitting(null);
    }
  }

  // ---------------- Not joined / removed ----------------
  if (creds === undefined) {
    return (
      <Shell>
        <Centered>
          <Loader2 className="h-8 w-8 animate-spin text-white/70" aria-hidden />
        </Centered>
      </Shell>
    );
  }

  if (!creds || fatal) {
    return (
      <Shell>
        <Centered>
          <p className="font-display text-2xl font-semibold text-white">{fatal ?? "Nuk ke hyrë në këtë lojë nga kjo pajisje."}</p>
          <Link href="/join" className={buttonClasses("accent", "lg", "mt-6")}>
            Hyr në një lojë
          </Link>
        </Centered>
      </Shell>
    );
  }

  if (!state) {
    return (
      <Shell>
        <Centered>
          <Loader2 className="h-8 w-8 animate-spin text-white/70" aria-hidden />
          <p className="mt-3 font-display text-lg text-white/80">Duke u lidhur…</p>
        </Centered>
      </Shell>
    );
  }

  const challenge = state.mode === "challenge";
  const test = Boolean(state.test_mode);
  const behind = state.ahead ? (
    <>
      {state.ahead.gap} pikë pas <span className="font-bold text-white">{state.ahead.nickname}</span>
    </>
  ) : state.player_count > 1 && state.score > 0 ? (
    <span className="inline-flex items-center gap-1.5 font-bold text-lime-300">
      <Trophy className="h-5 w-5" aria-hidden /> Je në krye!
    </span>
  ) : null;

  // ---------------- Lobby ----------------
  if (state.status === "lobby" && challenge) {
    return (
      <Shell state={state} lost={lost} screen={"challenge-lobby"}>
        <Centered>
          {state.avatar ? (
            <Animal avatar={state.avatar} view="body" mood="happy" className="h-44 w-32 animate-pop-in" />
          ) : (
            <div className="-rotate-6 rounded-3xl bg-lime-300 p-5 text-ink shadow-[0_6px_0_0_#4d7c0f]">
              <CalendarClock className="h-12 w-12" aria-hidden />
            </div>
          )}
          <h1 className="mt-7 text-4xl font-bold text-white">Përshëndetje, {state.nickname}!</h1>
          <p className="mt-2 font-display text-xl text-white/90">{state.quiz_title}</p>
          <p className="mt-3 max-w-sm text-white/70">
            {state.total_questions} pyetje me ritmin tënd.{" "}
            {test ? "Ky është një test: shpejtësia nuk ndikon dhe rezultati shfaqet kur të mbyllet." : "Përgjigju shpejt për më shumë pikë!"}
            {state.ends_at && <> E hapur deri më <LocalTime iso={state.ends_at} />.</>}
          </p>
          {notice && <p className="mt-4 font-bold text-red-300">{notice}</p>}
          <Button variant="accent" size="lg" className="mt-9 h-16 px-12 text-2xl" onClick={challengeNext} loading={advancing}>
            {!advancing && <Play className="h-6 w-6 fill-current" aria-hidden />} Fillo
          </Button>
        </Centered>
      </Shell>
    );
  }

  if (state.status === "lobby") {
    return (
      <Shell state={state} lost={lost} screen={"lobby"}>
        {state.avatar ? (
          <PhoneLobby gameId={gameId} playerId={creds.player_id} nickname={state.nickname} avatar={state.avatar} canDress={canDress} onWear={wear} />
        ) : (
        <Centered>
          <div className="animate-pop-in rounded-full bg-lime-300 p-5 text-ink shadow-[0_6px_0_0_#4d7c0f]">
            <Check className="h-12 w-12" strokeWidth={3.5} aria-hidden />
          </div>
          <h1 className="mt-7 text-4xl font-bold text-white">Je brenda, {state.nickname}!</h1>
          <p className="mt-2 text-lg text-white/75">Kërko emrin tënd në ekranin e mësuesit.</p>
          <p className="mt-10 inline-flex items-center gap-2 font-display text-lg text-white/80">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Po presim që të fillojë loja…
          </p>
        </Centered>
        )}
      </Shell>
    );
  }

  // ---------------- Finished: test ----------------
  if (state.status === "finished" && test) {
    const total = state.scored_count ?? 0;
    return (
      <Shell state={state} lost={lost} screen={`test-finished-${state.results_hidden}`}>
        <div className="flex flex-col items-center pt-8 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-ink">
            <GraduationCap className="h-11 w-11" aria-hidden />
          </span>
          <h1 className="mt-5 text-4xl font-bold text-white">{state.results_hidden ? "Testi u dorëzua" : "Testi mbaroi"}</h1>
          {state.results_hidden ? (
            <p className="mt-3 max-w-sm text-lg text-white/80">
              Rezultati dhe përgjigjet shfaqen këtu kur testi të mbyllet për të gjithë
              {state.ends_at && <> (<LocalTime iso={state.ends_at} />)</>}. Mund ta hapësh përsëri këtë faqe nga i njëjti telefon.
            </p>
          ) : (
            state.correct_count != null &&
            total > 0 && (
              <>
                <p className="mt-4 font-display text-6xl font-bold tabular-nums text-white">
                  {state.correct_count}
                  <span className="text-3xl text-white/60"> / {total}</span>
                </p>
                <p className="mt-1 text-lg text-white/80">përgjigje të sakta ({Math.round((state.correct_count / total) * 100)}%)</p>
              </>
            )
          )}
        </div>
        {!state.results_hidden && <PlayerReview creds={creds} test />}
        <Link href="/join" className={buttonClasses("ghost", "md", "mx-auto mt-6")}>
          Hyr në një lojë tjetër
        </Link>
      </Shell>
    );
  }

  // ---------------- Finished ----------------
  if (state.status === "finished") {
    const top3 = state.rank <= 3;
    return (
      <Shell state={state} lost={lost} screen={"finished"}>
        <div className="pt-4 text-center">
          {state.avatar ? (
            <div className="relative mx-auto w-fit animate-pop-in">
              {state.rank === 1 && <Crown className="absolute -right-3 -top-3 z-10 h-10 w-10 rotate-12 fill-[#ffbf1f] text-[#b07d00]" aria-hidden />}
              <div className="arms-up h-44 w-32">
                <Animal avatar={state.avatar} view="body" mood="happy" className="h-full w-full" />
              </div>
            </div>
          ) : (
          <div
            className={cn(
              "mx-auto flex h-24 w-24 animate-pop-in items-center justify-center rounded-full",
              top3 ? "bg-[#ffbf1f] text-[#2a1800] shadow-[0_6px_0_0_#b07d00]" : "bg-white text-indigo-600 shadow-[0_6px_0_0_rgb(0_0_0/0.25)]",
            )}
          >
            {top3 ? <Crown className="h-12 w-12" aria-hidden /> : <PartyPopper className="h-11 w-11" aria-hidden />}
          </div>
          )}
          <FestiveGreeting className="mt-3 font-display text-lg font-semibold text-[#ffd23f]" />
          <h1 className="mt-3 text-4xl font-bold text-white">{challenge && !state.game_over ? "Mbarove!" : "Loja mbaroi!"}</h1>
          <p className="mt-3 font-display text-2xl text-white">
            {challenge && !state.game_over ? "Je" : "Përfundove"} në vendin e <span className="font-bold text-lime-300">{state.rank}</span> nga {state.player_count}
          </p>
          <p className="mt-1 text-lg text-white/75">
            me <span className="font-bold tabular-nums text-white">{state.score}</span> pikë
          </p>
          {state.ahead && <p className="mt-1 text-white/70">{behind}</p>}
          {challenge && !state.game_over && (
            <p className="mx-auto mt-3 max-w-sm text-sm text-white/60">Sfida është ende e hapur, kështu që renditja mund të ndryshojë.</p>
          )}
        </div>
        {state.leaderboard && state.leaderboard.length > 0 && (
          <ol className="mt-8 space-y-2">
            {state.leaderboard.map((row) => (
              <li
                key={row.nickname}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-4 py-3 font-display text-lg",
                  row.nickname === state.nickname ? "bg-lime-300 text-ink" : "bg-white/10 text-white",
                )}
              >
                <span className="w-6 text-center font-bold opacity-60">{row.rank}</span>
                {row.rank === 1 && <Crown className="h-5 w-5 text-amber-400" aria-hidden />}
                {row.avatar && <PlayerAvatar avatar={row.avatar} nickname={row.nickname} size="sm" />}
                <span className="min-w-0 flex-1 truncate font-semibold">{row.nickname}</span>
                <span className="font-bold tabular-nums">{row.score}</span>
              </li>
            ))}
          </ol>
        )}
        {!challenge && <CheerBar gameId={gameId} playerId={creds.player_id} />}
        {creds && <PlayerReview creds={creds} />}
        <Link href="/join" className={buttonClasses("ghost", "md", "mx-auto mt-6")}>
          Hyr në një lojë tjetër
        </Link>
      </Shell>
    );
  }

  const q = state.question!;
  const mine = state.my_answer;
  const ordering = q.type === "ordering";
  // After the reveal: the right order next to the student's own.
  const orderResult = ordering && state.correct_indexes?.length ? (
    <OrderResult correct={state.correct_indexes.map((i) => q.options[i])} mine={mine?.option_indexes?.map((i) => q.options[i])} className="mt-4" />
  ) : null;
  const header = (
    <div className="mb-4 flex items-center justify-between">
      <span className="rounded-full bg-white/10 px-3 py-1 font-display font-semibold text-white/85">
        {state.current_index + 1} / {state.total_questions}
      </span>
      {state.status === "question" && ready && leadIn === 0 && (
        <TimerRing key={state.question_started_at ?? ""} limit={state.time_limit ?? 20} elapsedMs={elapsedMs} remaining={remaining} size={50} stroke={5} className="shadow-[0_4px_0_0_rgb(0_0_0/0.3)]" />
      )}
    </div>
  );

  const nextButton = challenge ? (
    <Button variant="accent" size="lg" className="mt-8 h-14 px-10 text-xl" onClick={challengeNext} loading={advancing}>
      {state.current_index + 1 >= state.total_questions ? (test ? "Dorëzo testin" : "Shiko rezultatin") : "Pyetja tjetër"}
      {!advancing && <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />}
    </Button>
  ) : (
    <p className="mt-5 inline-flex items-center gap-2 text-white/75">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Në pritje të pyetjes tjetër…
    </p>
  );

  // ---------------- Reveal: test ----------------
  if (state.status === "reveal" && test) {
    const right = mine?.is_correct === true;
    const solution = q.type === "short_answer" ? q.options : (state.correct_indexes ?? []).map((i) => optionLabel(q.options[i]));
    return (
      <Shell state={state} lost={lost} screen={`test-reveal-${state.current_index}`}>
        {header}
        <Centered>
          <div className="w-full rounded-[28px] bg-white p-7 text-ink shadow-[0_8px_0_0_rgb(0_0_0/0.25)]">
            {state.results_hidden || q.type === "poll" ? (
              <p className="font-display text-3xl font-bold">{mine ? "Përgjigja u ruajt" : "Pa përgjigje"}</p>
            ) : (
              <>
                <p className={cn("inline-flex items-center gap-2 font-display text-3xl font-bold", right ? "text-lime-700" : "text-red-700")}>
                  {right ? <Check className="h-8 w-8" strokeWidth={3} aria-hidden /> : <X className="h-8 w-8" strokeWidth={3} aria-hidden />}
                  {right ? "E saktë" : mine ? "E gabuar" : "Pa përgjigje"}
                </p>
                {!right && mine?.text && <p className="mt-3 text-lg">Shkruajte: <span className="font-bold">{mine.text}</span></p>}
                {!right && orderResult}
                {!right && !ordering && solution.length > 0 && (
                  <p className="mt-2 text-lg">
                    Përgjigja e saktë: <span className="font-bold">{solution.join(q.type === "short_answer" ? " / " : ", ")}</span>
                  </p>
                )}
                <Explanation variant="stage" text={state.explanation} className="mt-4 bg-amber-50 shadow-none" />
              </>
            )}
          </div>
          {notice && <p className="mt-4 font-bold text-red-300">{notice}</p>}
          {nextButton}
        </Centered>
      </Shell>
    );
  }

  // ---------------- Reveal: poll ----------------
  if (state.status === "reveal" && q.type === "poll") {
    return (
      <Shell state={state} lost={lost} screen={`poll-${state.current_index}`}>
        {header}
        <Centered>
          <div className="w-full animate-pop-in rounded-[28px] bg-white/15 p-8 text-white shadow-[0_8px_0_0_rgb(0_0_0/0.25)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-300 text-[#2a1800]">
              <BarChart3 className="h-9 w-9" aria-hidden />
            </div>
            <p className="mt-4 font-display text-4xl font-bold">{mine ? "Faleminderit!" : "Pa përgjigje"}</p>
            <p className="mt-2 text-lg opacity-90">
              {mine ? (
                <>
                  Zgjodhe:{" "}
                  <span className="font-bold">
                    {(mine.option_indexes?.length ? mine.option_indexes : [mine.option_index]).map((i) => optionLabel(q.options[i])).join(", ")}
                  </span>
                </>
              ) : (
                "Ky ishte një sondazh, pa pikë."
              )}
            </p>
            <p className="mt-3 text-white/70">Shiko ekranin e madh për rezultatet.</p>
          </div>
          <p className="mt-7 font-display text-2xl text-white">
            Je në vendin e <span className="font-bold text-lime-300">{state.rank}</span> me <span className="font-bold tabular-nums">{state.score}</span> pikë
          </p>
          {challenge ? (
            <Button variant="accent" size="lg" className="mt-8 h-14 px-10 text-xl" onClick={challengeNext} loading={advancing}>
              {state.current_index + 1 >= state.total_questions ? "Shiko rezultatin" : "Pyetja tjetër"}
              {!advancing && <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />}
            </Button>
          ) : (
            <>
              <CheerBar gameId={gameId} playerId={creds.player_id} />
              <p className="mt-5 inline-flex items-center gap-2 text-white/75">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Në pritje të pyetjes tjetër…
              </p>
            </>
          )}
        </Centered>
      </Shell>
    );
  }

  // ---------------- Reveal ----------------
  if (state.status === "reveal") {
    const correct = mine?.is_correct === true;
    const correctList = state.correct_indexes?.length ? state.correct_indexes : state.correct_index != null ? [state.correct_index] : [];
    const correctText = correctList.length ? correctList.map((i) => optionLabel(q.options[i])).join(q.type === "short_answer" ? " / " : ", ") : null;
    return (
      <Shell state={state} lost={lost} screen={`reveal-${state.current_index}`}>
        {header}
        <Centered>
          <div
            className={cn(
              "w-full animate-pop-in rounded-[28px] p-8",
              correct
                ? "bg-lime-300 text-ink shadow-[0_8px_0_0_#4d7c0f]"
                : mine
                  ? "bg-[#ff6145] text-white shadow-[0_8px_0_0_#b93a1f]"
                  : "bg-white/15 text-white shadow-[0_8px_0_0_rgb(0_0_0/0.25)]",
            )}
          >
            {state.avatar ? (
              <AvatarReaction
                avatar={state.avatar}
                nickname={state.nickname}
                result={correct ? "right" : mine ? "wrong" : "none"}
                line={avatarLine(correct ? "right" : mine ? "wrong" : "none", { index: state.current_index, streak: state.streak, double: q.points === 2 })}
                badges={liveBadges({ rank: state.rank, streak: state.streak, climbed })}
              />
            ) : (
            <div className={cn("mx-auto flex h-16 w-16 items-center justify-center rounded-full", correct ? "bg-ink text-lime-300" : "bg-white/25")}>
              {correct ? (
                <Check className="h-10 w-10" strokeWidth={3.5} aria-hidden />
              ) : mine ? (
                <X className="h-10 w-10" strokeWidth={3.5} aria-hidden />
              ) : (
                <Hourglass className="h-9 w-9" aria-hidden />
              )}
            </div>
            )}
            <p className="mt-4 font-display text-4xl font-bold">{correct ? "E saktë!" : mine ? "Gabim!" : "Pa përgjigje"}</p>
            {correct && (
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                {mine?.points ? (
                  <>
                    +<CountUp from={0} to={mine.points} duration={1100} delay={350} /> pikë
                    {q.points === 2 && (
                      <span className="ml-2 inline-block -rotate-6 animate-pop-in rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] px-2 align-middle text-xl font-bold text-[#2a1800] shadow-[0_3px_0_0_#b45309] [animation-delay:900ms]">
                        ×2
                      </span>
                    )}
                  </>
                ) : (
                  "Kjo pyetje s'kishte pikë"
                )}
              </p>
            )}
            {!correct && mine?.text && (
              <p className="mt-2 text-lg opacity-90">
                Shkruajte: <span className="font-bold">{mine.text}</span>
              </p>
            )}
            {!correct && orderResult}
            {!correct && !ordering && correctText && (
              <p className="mt-2 text-lg opacity-90">
                {correctList.length > 1 && q.type !== "short_answer" ? "Përgjigjet e sakta" : "Përgjigja e saktë"}: <span className="font-bold">{correctText}</span>
              </p>
            )}
            <Explanation variant="stage" text={state.explanation} className="mt-4 w-full max-w-sm animate-enter [animation-delay:600ms]" />
            {(state.streak ?? 0) >= 2 && (
              <p
                className={cn(
                  "mt-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-display font-semibold",
                  correct ? "bg-ink text-lime-300" : "bg-white/25",
                )}
              >
                <Flame className="h-5 w-5" aria-hidden /> {state.streak} radhazi
              </p>
            )}
          </div>
          {state.avatar && canDress && earnsGift(correct, state.streak) && (
            <GiftBox key={state.current_index} gameId={gameId} index={state.current_index} avatar={state.avatar} onWear={wear} />
          )}
          <p className="mt-7 font-display text-2xl text-white">
            Je në vendin e <span className="font-bold text-lime-300">{state.rank}</span> me <span className="font-bold tabular-nums">{state.score}</span> pikë
          </p>
          {climbed > 0 && (
            <p className="mt-2 inline-flex animate-pop-in items-center gap-1 rounded-full bg-[#12b5a5] px-3 py-1 font-display font-semibold text-white [animation-delay:600ms]">
              <ArrowUp className="h-4 w-4" strokeWidth={3} aria-hidden /> U ngjite {climbed === 1 ? "një vend" : `${climbed} vende`}!
            </p>
          )}
          {behind && <p className="mt-1 text-white/70">{behind}</p>}
          {challenge ? (
            <Button variant="accent" size="lg" className="mt-8 h-14 px-10 text-xl" onClick={challengeNext} loading={advancing}>
              {state.current_index + 1 >= state.total_questions ? "Shiko rezultatin" : "Pyetja tjetër"}
              {!advancing && <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />}
            </Button>
          ) : (
            <>
              <CheerBar gameId={gameId} playerId={creds.player_id} />
              <p className="mt-5 inline-flex items-center gap-2 text-white/75">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Në pritje të pyetjes tjetër…
              </p>
            </>
          )}
        </Centered>
      </Shell>
    );
  }

  // ---------------- Get ready ----------------
  if (!mine && (!ready || leadIn > 0) && q.points === 2 && q.type !== "poll" && !test && !state.revote) {
    return (
      <Shell state={state} lost={lost} screen={`ready-${state.current_index}`}>
        {header}
        <Centered>
          <div className="relative flex w-full flex-col items-center overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#ffbf1f]/25 to-transparent px-4 py-8">
            <div aria-hidden className="pointer-events-none absolute inset-0 animate-gold-flash-quick rounded-[2rem] bg-[#ffe27a]" />
            <div className="relative flex animate-screen-shake flex-col items-center">
              <div className="animate-double-slam">
                <span className="gold-text block font-display text-[7rem] font-bold leading-none drop-shadow-[0_6px_0_rgb(120_53_15/0.6)]">×2</span>
              </div>
              <p className="mt-1 -rotate-2 animate-pop-in rounded-2xl bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] px-4 py-1 font-display text-2xl font-bold uppercase text-[#2a1800] shadow-[0_5px_0_0_#b45309] [animation-delay:550ms]">
                Pikë të dyfishta!
              </p>
              {state.current_index + 1 === state.total_questions && state.total_questions > 1 && (
                <p className="mt-3 rounded-full bg-[#ff6145] px-4 py-1 font-display text-lg font-bold text-white">Pyetja e fundit!</p>
              )}
              <p className="mt-5 animate-enter font-display text-xl font-semibold text-white [animation-delay:700ms]">
                <QuestionText text={q.text} />
              </p>
              <div className="mt-6 flex h-20 w-20 animate-pop-in items-center justify-center rounded-full bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] font-display text-5xl font-bold tabular-nums text-[#2a1800] shadow-[0_6px_0_0_#b45309] [animation-delay:800ms]">
                <span key={leadIn} className="animate-count">
                  {ready ? leadIn : ""}
                </span>
              </div>
            </div>
          </div>
        </Centered>
      </Shell>
    );
  }

  if (!mine && (!ready || leadIn > 0)) {
    return (
      <Shell state={state} lost={lost} screen={`ready-${state.current_index}`}>
        {header}
        <Centered>
          {state.avatar && !test && <Animal avatar={state.avatar} view="body" mood="happy" className="mb-3 h-32 w-24 animate-pop-in" />}
          <p className="font-display text-2xl font-semibold text-lime-300">{state.revote ? "Votoni përsëri!" : "Bëhu gati!"}</p>
          {state.current_index + 1 === state.total_questions && state.total_questions > 1 && (
            <p className="mt-2 rounded-full bg-[#ff6145] px-4 py-1 font-display text-lg font-bold text-white">Pyetja e fundit!</p>
          )}
          {q.type === "poll" ? (
            <p className="mt-3 -rotate-2 rounded-full bg-amber-300 px-4 py-1 font-display text-lg font-bold text-[#2a1800]">Sondazh: thuaj mendimin tënd</p>
          ) : (
            q.points === 2 && !state.revote && (
              <p className="mt-3 -rotate-2 rounded-full bg-[#ffbf1f] px-4 py-1 font-display text-lg font-bold text-[#2a1800]">Pikë të dyfishta!</p>
            )
          )}
          <p className="mt-5 font-display text-2xl font-semibold text-white"><QuestionText text={q.text} /></p>
          <div className="mt-7 flex h-24 w-24 animate-pop-in items-center justify-center rounded-full bg-white font-display text-5xl font-bold tabular-nums text-ink shadow-[0_8px_0_0_rgb(0_0_0/0.3)] [animation-delay:250ms]">
            <span key={leadIn} className="animate-count">
              {ready ? leadIn : ""}
            </span>
          </div>
        </Centered>
      </Shell>
    );
  }

  // ---------------- Answer locked / time up ----------------
  if (mine || remaining <= 0 || notice) {
    return (
      <Shell state={state} lost={lost} screen={`locked-${state.current_index}`}>
        {header}
        <Centered>
          {mine ? (
            <>
              {state.avatar && !test && (
                <div className="mb-5 flex flex-col items-center">
                  <span className="relative mb-4 animate-bubble rounded-2xl bg-white px-4 py-2 font-display text-lg font-bold leading-tight text-ink shadow-[0_3px_0_0_rgb(0_0_0/0.2)] after:absolute after:-bottom-1.5 after:left-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:rotate-45 after:bg-white">
                    {waitingLine(state.current_index, q.type === "poll")}
                  </span>
                  <div className="h-44 w-32 animate-pop-in">
                    <Animal avatar={state.avatar} view="body" mood={q.type === "poll" ? "happy" : "think"} className="h-full w-full animate-idle-bob" />
                  </div>
                </div>
              )}
              {mine.text ? (
                <p className="max-w-full break-words rounded-2xl bg-white px-6 py-3 font-display text-2xl font-bold text-ink shadow-[0_5px_0_0_rgb(0_0_0/0.25)]">{mine.text}</p>
              ) : (
              <div className="flex flex-wrap justify-center gap-3">
                {(mine.option_indexes?.length ? mine.option_indexes : [mine.option_index]).map((i, n, all) => (
                  <div
                    key={i}
                    className={cn(
                      "flex animate-pop-in items-center justify-center rounded-3xl",
                      state.avatar ? "h-14 w-14 rounded-2xl" : all.length > 1 ? "h-20 w-20" : "h-28 w-28",
                      ANSWER_STYLES[i].tile,
                      ANSWER_STYLES[i].text,
                    )}
                  >
                    <AnswerIcon index={i} className="h-full w-full bg-transparent" iconClassName={state.avatar ? "h-8 w-8" : all.length > 1 ? "h-10 w-10" : "h-14 w-14"} />
                  </div>
                ))}
              </div>
              )}
              <p className="mt-5 font-display text-3xl font-bold text-white">Përgjigja u dërgua!</p>
              <p className="mt-1 text-lg text-white/70">Po presim të tjerët…</p>
            </>
          ) : (
            <>
              {state.avatar && !test ? <Animal avatar={state.avatar} view="body" mood="sad" className="h-44 w-32 animate-pop-in" /> : <Hourglass className="h-14 w-14 text-white/70" aria-hidden />}
              <p className="mt-5 font-display text-3xl font-bold text-white">{notice ?? "Koha mbaroi!"}</p>
            </>
          )}
        </Centered>
      </Shell>
    );
  }

  // ---------------- Question ----------------
  return (
    <Shell state={state} lost={lost} screen={`question-${state.current_index}`}>
      {hurry && <div aria-hidden className="pointer-events-none fixed hurry inset-0 z-30 shadow-[inset_0_0_60px_8px_rgb(255_97_69/0.75)]" />}
      {header}
      <h1 className="rounded-3xl bg-white p-5 text-center font-display text-2xl font-semibold leading-snug text-ink shadow-[0_5px_0_0_rgb(0_0_0/0.25)]">
        <QuestionText text={q.text} />
      </h1>
      {q.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={q.image_url} alt="" referrerPolicy="no-referrer" className="mx-auto mt-4 max-h-44 w-full rounded-2xl object-contain" />
      )}
      {q.type === "poll" && (
        <p className="mt-4 self-center rounded-full bg-amber-300 px-4 py-1 text-center font-display font-bold text-[#2a1800]">
          Sondazh: s&apos;ka përgjigje të gabuar
        </p>
      )}
      {q.select_all && (
        <p className="mt-4 self-center rounded-full bg-lime-300 px-4 py-1 text-center font-display font-bold text-ink">
          Zgjidh të gjitha përgjigjet e sakta
        </p>
      )}
      {state.revote && (
        <p className="mt-4 self-center rounded-full bg-amber-300 px-4 py-1 text-center font-display font-bold text-[#2a1800]">Votimi i dytë: ky vlen</p>
      )}
      {ordering ? (
        <div className="mt-4">
          <p className="mb-3 text-center font-display font-bold text-white">Preki me radhë, nga e para te e fundit</p>
          <OrderPicker options={q.options} order={picks} onToggle={(i) => setPicks((p) => toggleOrder(p, i))} disabled={submitting !== null} />
        </div>
      ) : q.type === "short_answer" ? (
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            answer(draft);
          }}
        >
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={submitting !== null}
            maxLength={MAX_WRITTEN}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            placeholder="Shkruaj përgjigjen…"
            aria-label="Përgjigja jote"
            className="h-16 w-full rounded-2xl border-4 border-white bg-white px-5 font-display text-2xl font-semibold text-ink placeholder:text-ink/40 focus:border-lime-300 focus:outline-none"
          />
          <Button type="submit" variant="accent" size="lg" className="mt-4 h-14 w-full text-xl" disabled={!draft.trim()} loading={submitting === -1}>
            {submitting !== -1 && <Send className="h-5 w-5" aria-hidden />} Dërgo
          </Button>
          <p className="mt-3 text-center text-white/75">Shkronjat e mëdha dhe ë/ç nuk ndikojnë.</p>
        </form>
      ) : (
      <div className={cn("mt-5 grid flex-1 gap-3", q.options.length > 2 ? "grid-cols-2" : "grid-cols-1")}>
        {q.options.map((option, i) => {
          const picked = picks.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() =>
                q.select_all ? setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i].sort((a, b) => a - b))) : answer(i)
              }
              disabled={submitting !== null}
              aria-pressed={q.select_all ? picked : undefined}
              className={cn(
                "motion-transition relative flex min-h-28 animate-pop-in flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center transition-[filter,box-shadow,transform] duration-300 active:translate-y-[4px] active:shadow-none",
                ANSWER_STYLES[i].tile,
                ANSWER_STYLES[i].hover,
                ANSWER_STYLES[i].text,
                (submitting === i || picked) && "ring-4 ring-white",
                // The tap shows at once: the others step back while it is sent.
                submitting === i && "scale-[1.03]",
                submitting !== null && submitting !== i && !picked && "scale-95 brightness-[0.45]",
                q.select_all && picks.length > 0 && !picked && "brightness-[0.7]",
              )}
              style={{ animationDelay: `${80 + i * 70}ms` }}
            >
              {q.select_all && (
                <span
                  className={cn(
                    "absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg border-[3px] border-white",
                    picked ? "bg-white text-ink" : "bg-transparent",
                  )}
                  aria-hidden
                >
                  {picked && <Check className="h-4 w-4" strokeWidth={4} />}
                </span>
              )}
              <AnswerIcon index={i} className="h-12 w-12 bg-transparent" iconClassName="h-10 w-10" />
              <span className="break-words font-display text-lg font-semibold sm:text-xl">{optionLabel(option)}</span>
            </button>
          );
        })}
      </div>
      )}
      {(q.select_all || ordering) && (
        <Button
          variant="accent"
          size="lg"
          className="mt-4 h-14 w-full text-xl"
          onClick={() => answer(picks)}
          disabled={ordering ? picks.length < q.options.length : picks.length === 0}
          loading={submitting === -1}
        >
          {submitting !== -1 && <Send className="h-5 w-5" aria-hidden />}
          {ordering ? (picks.length < q.options.length ? `Vendosur ${picks.length} nga ${q.options.length}` : "Dërgo") : picks.length === 0 ? "Zgjidh përgjigjet" : `Dërgo (${picks.length})`}
        </Button>
      )}
    </Shell>
  );
}
