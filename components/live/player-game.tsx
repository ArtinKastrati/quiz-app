"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarClock, Check, Crown, Flame, Hourglass, Loader2, PartyPopper, Play, Trophy, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Stage } from "./stage";
import { SoundToggle } from "./sound-toggle";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import {
  LETTERS,
  OPTION_STYLES,
  clearCredentials,
  loadCredentials,
  useLiveSync,
  useQuestionClock,
  type PlayerCredentials,
  type PlayerState,
} from "@/lib/live";
import { formatDateTime } from "@/lib/quiz";
import { sounds } from "@/lib/sound";
import { createClient } from "@/lib/supabase/client";

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function Shell({ children, state }: { children: React.ReactNode; state?: PlayerState | null }) {
  return (
    <Stage>
      <header className="flex h-14 items-center justify-between border-b border-white/[0.06] px-4">
        <Brand href="/join" />
        <div className="flex items-center gap-2 text-sm">
          {state && (
            <>
              <span className="max-w-32 truncate font-medium">{state.nickname}</span>
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-1 font-semibold tabular-nums text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
                {state.score}
              </span>
            </>
          )}
          <SoundToggle />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">{children}</main>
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

  useEffect(() => {
    setCreds(loadCredentials(gameId));
  }, [gameId]);

  const refresh = useCallback(async () => {
    if (!creds) return;
    try {
      const before = Date.now();
      const { data, error } = await createClient().rpc("player_state", { p_player_id: creds.player_id, p_token: creds.token });
      const after = Date.now();
      if (error) throw error;
      const s = data as PlayerState;
      setOffset(new Date(s.server_now).getTime() - (before + after) / 2);
      setState(s);
    } catch (e) {
      const message = friendlyError(e);
      if (/no longer in this game/i.test(message)) {
        clearCredentials(gameId);
        setFatal("You were removed from this game.");
      }
      // Network hiccups are retried by the next poll.
    }
  }, [creds, gameId]);

  const ping = useLiveSync(gameId, refresh, 2000);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Clear per-question messages when the question changes.
  const questionKey = state ? `${state.status}:${state.current_index}` : "";
  useEffect(() => {
    setNotice(null);
    setSubmitting(null);
  }, [questionKey]);

  const { remaining, leadIn, ready } = useQuestionClock(
    state?.question_started_at ?? null,
    state?.time_limit ?? 20,
    state?.status === "question",
    offset,
  );

  // Sounds for the result of each question and the end of the game.
  const soundKey = state ? `${state.status}:${state.current_index}` : "";
  const lastSound = useRef("");
  useEffect(() => {
    if (!state || soundKey === lastSound.current) return;
    lastSound.current = soundKey;
    if (state.status === "reveal") {
      if (state.my_answer?.is_correct) sounds.correct();
      else sounds.wrong();
    } else if (state.status === "finished" && state.rank <= 3) {
      sounds.fanfare();
    }
  }, [soundKey, state]);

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

  async function answer(optionIndex: number) {
    if (!creds || !state || submitting !== null || state.my_answer) return;
    setSubmitting(optionIndex);
    sounds.lock();
    try {
      const { data, error } = await createClient().rpc("submit_answer", {
        p_player_id: creds.player_id,
        p_token: creds.token,
        p_question_index: state.current_index,
        p_option_index: optionIndex,
      });
      if (error) throw error;
      const res = data as { accepted: boolean; reason?: string };
      if (!res.accepted) {
        setNotice(res.reason === "late" ? "Too late! Time ran out." : res.reason === "closed" ? "This question is closed." : null);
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
          <Loader2 className="h-6 w-6 animate-spin text-muted" aria-hidden />
        </Centered>
      </Shell>
    );
  }

  if (!creds || fatal) {
    return (
      <Shell>
        <Centered>
          <p className="text-lg font-semibold">{fatal ?? "You haven't joined this game on this device."}</p>
          <Link href="/join" className="mt-4 rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500">
            Join a game
          </Link>
        </Centered>
      </Shell>
    );
  }

  if (!state) {
    return (
      <Shell>
        <Centered>
          <Loader2 className="h-6 w-6 animate-spin text-muted" aria-hidden />
          <p className="mt-2 text-muted">Connecting…</p>
        </Centered>
      </Shell>
    );
  }

  const challenge = state.mode === "challenge";

  // ---------------- Lobby ----------------
  if (state.status === "lobby" && challenge) {
    return (
      <Shell state={state}>
        <Centered>
          <div className="rounded-full bg-indigo-500/15 p-4 text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
            <CalendarClock className="h-10 w-10" aria-hidden />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white">Hi {state.nickname}!</h1>
          <p className="mt-1 text-lg text-white/90">{state.quiz_title}</p>
          <p className="mt-3 max-w-sm text-muted">
            {state.total_questions} questions at your own pace. Answer fast for more points!
            {state.ends_at && <> Open until {formatDateTime(state.ends_at)}.</>}
          </p>
          {notice && <p className="mt-4 text-sm text-red-300">{notice}</p>}
          <Button size="lg" className="mt-8 h-14 px-8 text-lg" onClick={challengeNext} loading={advancing}>
            {!advancing && <Play className="h-5 w-5" aria-hidden />} Start
          </Button>
        </Centered>
      </Shell>
    );
  }

  if (state.status === "lobby") {
    return (
      <Shell state={state}>
        <Centered>
          <div className="rounded-full bg-emerald-500/15 p-4 text-emerald-300 ring-1 ring-inset ring-emerald-500/30">
            <Check className="h-10 w-10" aria-hidden />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white">You&apos;re in, {state.nickname}!</h1>
          <p className="mt-2 text-muted">Look for your name on the host&apos;s screen.</p>
          <p className="mt-8 inline-flex items-center gap-2 text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Waiting for the host to start…
          </p>
        </Centered>
      </Shell>
    );
  }

  // ---------------- Finished ----------------
  if (state.status === "finished") {
    return (
      <Shell state={state}>
        <div className="text-center">
          <PartyPopper className="mx-auto h-10 w-10 text-indigo-600 dark:text-indigo-400" aria-hidden />
          <h1 className="mt-3 text-2xl font-semibold">{challenge && !state.game_over ? "All done!" : "Game over!"}</h1>
          <p className="mt-2 text-lg">
            {challenge && !state.game_over ? "You're" : "You finished"} <span className="font-semibold">{ordinal(state.rank)}</span> of{" "}
            {state.player_count} with <span className="font-semibold tabular-nums">{state.score}</span> points.
          </p>
          {state.ahead && (
            <p className="mt-1 text-sm text-muted">
              {state.ahead.gap} points behind {state.ahead.nickname}
            </p>
          )}
          {challenge && !state.game_over && (
            <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
              The challenge is still open, so the ranking can change as others play.
            </p>
          )}
        </div>
        {state.leaderboard && state.leaderboard.length > 0 && (
          <ol className="mt-8 space-y-2">
            {state.leaderboard.map((row) => (
              <li
                key={row.nickname}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-4 py-3",
                  row.nickname === state.nickname ? "border-indigo-400/50 bg-indigo-500/15" : "border-white/[0.08] bg-white/[0.04]",
                )}
              >
                <span className="w-6 text-center font-semibold text-muted">{row.rank}</span>
                {row.rank === 1 && <Crown className="h-4 w-4 text-amber-500" aria-hidden />}
                <span className="min-w-0 flex-1 truncate font-medium">{row.nickname}</span>
                <span className="font-semibold tabular-nums">{row.score}</span>
              </li>
            ))}
          </ol>
        )}
        <Link href="/join" className="mx-auto mt-8 rounded-lg border border-white/10 bg-white/[0.06] px-5 py-2.5 font-medium text-white hover:bg-white/10">
          Join another game
        </Link>
      </Shell>
    );
  }

  const q = state.question!;
  const mine = state.my_answer;
  const header = (
    <div className="mb-4 flex items-center justify-between text-sm">
      <span className="font-medium text-muted">
        Question {state.current_index + 1} of {state.total_questions}
      </span>
      {state.status === "question" && ready && leadIn === 0 && (
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full border-[3px] font-bold tabular-nums",
            remaining >= 100 ? "text-xs" : "text-sm",
            remaining <= 5 ? "border-red-500 text-red-600" : "border-indigo-500",
          )}
          aria-label={`${remaining} seconds left`}
        >
          {remaining}
        </span>
      )}
    </div>
  );

  // ---------------- Reveal ----------------
  if (state.status === "reveal") {
    const correct = mine?.is_correct === true;
    const correctText = state.correct_index != null ? q.options[state.correct_index] : null;
    return (
      <Shell state={state}>
        {header}
        <Centered>
          <div
            className={cn(
              "w-full rounded-3xl p-8 text-white shadow-2xl",
              correct ? "bg-gradient-to-b from-emerald-500 to-emerald-700 shadow-emerald-950/50" : mine ? "bg-gradient-to-b from-rose-500 to-rose-700 shadow-rose-950/50" : "bg-gradient-to-b from-slate-600 to-slate-700",
            )}
          >
            {correct ? <Check className="mx-auto h-12 w-12" aria-hidden /> : mine ? <X className="mx-auto h-12 w-12" aria-hidden /> : <Hourglass className="mx-auto h-12 w-12" aria-hidden />}
            <p className="mt-3 text-3xl font-bold">{correct ? "Correct!" : mine ? "Not quite" : "No answer"}</p>
            {correct && <p className="mt-1 text-xl font-semibold">{mine?.points ? `+${mine.points} points` : "No points on this one"}</p>}
            {!correct && correctText && (
              <p className="mt-2 text-white/90">
                The answer was <span className="font-semibold">{correctText}</span>
              </p>
            )}
            {(state.streak ?? 0) >= 2 && (
              <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-sm font-medium">
                <Flame className="h-4 w-4" aria-hidden /> {state.streak} in a row
              </p>
            )}
          </div>
          <p className="mt-6 text-lg">
            You&apos;re in <span className="font-semibold">{ordinal(state.rank)}</span> place with{" "}
            <span className="font-semibold tabular-nums">{state.score}</span> points
          </p>
          <p className="mt-1 text-sm text-muted">
            {state.ahead ? (
              <>
                {state.ahead.gap} points behind <span className="font-medium text-white">{state.ahead.nickname}</span>
              </>
            ) : state.player_count > 1 && state.score > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden /> You&apos;re in the lead!
              </span>
            ) : null}
          </p>
          {challenge ? (
            <Button size="lg" className="mt-8 h-14 px-8 text-lg" onClick={challengeNext} loading={advancing}>
              {state.current_index + 1 >= state.total_questions ? "See results" : "Next question"}
              {!advancing && <ArrowRight className="h-5 w-5" aria-hidden />}
            </Button>
          ) : (
            <p className="mt-6 inline-flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Waiting for the next question…
            </p>
          )}
        </Centered>
      </Shell>
    );
  }

  // ---------------- Get ready ----------------
  if (!mine && (!ready || leadIn > 0)) {
    return (
      <Shell state={state}>
        {header}
        <Centered>
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-muted">Get ready</p>
          {q.points === 2 && <p className="mt-2 rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold text-amber-300">Double points!</p>}
          <p className="mt-4 text-xl font-semibold text-white">{q.text}</p>
          <div
            key={leadIn}
            className="mt-8 flex h-24 w-24 animate-[pop_0.35s_ease-out] items-center justify-center rounded-full bg-indigo-600 text-5xl font-bold tabular-nums text-white"
          >
            {ready ? leadIn : ""}
          </div>
        </Centered>
      </Shell>
    );
  }

  // ---------------- Question ----------------
  if (mine || remaining <= 0 || notice) {
    return (
      <Shell state={state}>
        {header}
        <Centered>
          {mine ? (
            <>
              <div className={cn("flex h-20 w-20 items-center justify-center rounded-2xl text-3xl font-bold text-white", OPTION_STYLES[mine.option_index].split(" ")[0])}>
                {LETTERS[mine.option_index]}
              </div>
              <p className="mt-4 text-2xl font-semibold">Answer locked in!</p>
              <p className="mt-1 text-muted">Waiting for the others…</p>
            </>
          ) : (
            <>
              <Hourglass className="h-12 w-12 text-muted" aria-hidden />
              <p className="mt-4 text-2xl font-semibold">{notice ?? "Time's up!"}</p>
            </>
          )}
        </Centered>
      </Shell>
    );
  }

  return (
    <Shell state={state}>
      {header}
      <h1 className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center text-xl font-semibold leading-snug text-white">{q.text}</h1>
      {q.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={q.image_url}
          alt=""
          referrerPolicy="no-referrer"
          className="mx-auto mt-3 max-h-44 w-full rounded-xl object-contain"
        />
      )}
      <div className={cn("mt-4 grid flex-1 gap-3", q.options.length > 2 ? "grid-cols-2" : "grid-cols-1")}>
        {q.options.map((option, i) => (
          <button
            key={i}
            type="button"
            onClick={() => answer(i)}
            disabled={submitting !== null}
            className={cn(
              "flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center text-white shadow-lg shadow-black/25 transition-transform active:scale-[0.97] disabled:opacity-60",
              OPTION_STYLES[i],
              submitting === i && "ring-4 ring-white/70",
            )}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/15 text-lg font-bold ring-1 ring-inset ring-white/20">
              {submitting === i ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : LETTERS[i]}
            </span>
            <span className="break-words text-base font-semibold sm:text-lg">{option}</span>
          </button>
        ))}
      </div>
    </Shell>
  );
}
