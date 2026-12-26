"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Dices,
  ListOrdered,
  BarChart3,
  Check,
  Crown,
  Eye,
  GraduationCap,
  PenLine,
  LayoutDashboard,
  Lock,
  LockOpen,
  Maximize,
  MessagesSquare,
  Minimize,
  Play,
  RotateCcw,
  Palette,
  Shuffle,
  SlidersHorizontal,
  Smile,
  Square,
  Timer,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { JoinQrCode } from "./join-qr-code";
import { SoundToggle } from "./sound-toggle";
import { useFullscreen } from "./use-fullscreen";
import { CountUp } from "./count-up";
import { TimerRing } from "./timer-ring";
import { Confetti } from "./confetti";
import { ANSWER_STYLES, AnswerIcon, optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import {
  HOST_GAME_COLUMNS,
  correctIndexes,
  isSelectAllQuestion,
  measureClockOffset,
  questionLimit,
  useLiveSync,
  useQuestionClock,
  type HostGame as HostGameRow,
  type LiveAnswer,
  type LivePlayer,
} from "@/lib/live";
import { onSoundChange, setSoundEnabled, soundEnabled, sounds, startMusic, startThinking, stopMusic } from "@/lib/sound";
import { createClient } from "@/lib/supabase/client";
import { QuestionText } from "@/components/quiz/question-text";
import { Explanation } from "@/components/quiz/explanation";
import { fetchPlayers } from "@/lib/avatars";
import { PlayerAvatar } from "./avatar";
import { RaceTrack } from "./race-track";
import { liveBadges } from "@/lib/awards";
import { AwardsCeremony } from "./awards-ceremony";
import { Animal } from "@/components/avatar/animal";
import { Fireworks } from "@/components/festive/scenery";
import { FestiveGreeting } from "@/components/festive/greeting";
import { useFestive } from "@/components/festive/use-festive";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CheerLayer } from "./cheers";
import { Playground } from "./playground";
import { MissingStudents } from "@/components/classes/missing-students";
import { WrittenAnswers } from "./written-answers";
import { groupWritten } from "@/lib/written";
import { ConnectionNotice, useConnection } from "./connection-notice";
import { useWakeLock } from "./use-wake-lock";

const TIME_LIMITS = [5, 10, 20, 30, 45, 60, 90, 120];

/** Below this share of right answers a question is worth talking over. */
const DISCUSS_BELOW = 0.7;

const QUESTION_COUNTS = [3, 5, 10, 15, 20, 25, 30, 40, 50];

export function HostGame({ initialGame }: { initialGame: HostGameRow }) {
  const router = useRouter();
  const [game, setGame] = useState(initialGame);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  // Answers are tagged with the question they belong to, so answers from the
  // previous question are never counted against a new one.
  const [answerSet, setAnswerSet] = useState<{ index: number; list: LiveAnswer[] }>({ index: -1, list: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [origin, setOrigin] = useState("");
  // After a reveal the host can show the scoreboard before moving on.
  const [scoreboardFor, setScoreboardFor] = useState<number | null>(null);
  const [podiumStep, setPodiumStep] = useState(0);
  const revealedFor = useRef<number | null>(null);
  const fullscreen = useFullscreen();
  const festive = useFestive();
  const winter = game.theme ? game.theme === "winter" : festive;
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  // When many get a question wrong, stop before the answer is shown so the
  // class can talk it over and vote again. Remembered on this computer.
  const [revoteOn, setRevoteOn] = useState(true);
  useEffect(() => {
    if (localStorage.getItem("quizzo-revote") === "off") setRevoteOn(false);
  }, []);
  const toggleRevote = useCallback(() => {
    setRevoteOn((on) => {
      try {
        localStorage.setItem("quizzo-revote", on ? "off" : "on");
      } catch {}
      return !on;
    });
  }, []);
  const [heldFor, setHeldFor] = useState<number | null>(null);
  // Whether taps and reactions from the phones reach this screen.
  const [interactive, setInteractive] = useState(true);
  useEffect(() => {
    if (localStorage.getItem("quizzo-interactive") === "off") setInteractive(false);
  }, []);
  const toggleInteractive = useCallback(() => {
    setInteractive((on) => {
      try {
        localStorage.setItem("quizzo-interactive", on ? "off" : "on");
      } catch {}
      return !on;
    });
  }, []);

  // A slow reply must never overwrite a newer one.
  const requests = useRef({ sent: 0, shown: 0 });
  const { lost, report } = useConnection();
  useWakeLock(game.status !== "finished");
  const refresh = useCallback(async () => {
    const request = ++requests.current.sent;
    const supabase = createClient();
    const [g, p] = await Promise.all([
      supabase.from("live_games").select(HOST_GAME_COLUMNS).eq("id", initialGame.id).maybeSingle(),
      fetchPlayers(supabase, initialGame.id),
    ]);
    report(!g.error);
    if (!g.data) return;
    const nextGame = g.data as HostGameRow;
    const a = await supabase
      .from("live_answers")
      // "*": answer_text only exists after migration 0015.
      .select("*")
      .eq("game_id", initialGame.id)
      .eq("question_index", nextGame.current_index);
    if (request < requests.current.shown) return;
    requests.current.shown = request;
    // Update everything in one go so the screen never mixes old and new data.
    setGame(nextGame);
    if (a.data) setAnswerSet({ index: nextGame.current_index, list: a.data as LiveAnswer[] });
    if (p.data) setPlayers(p.data as LivePlayer[]);
  }, [initialGame.id, report]);

  const ping = useLiveSync(initialGame.id, refresh, 2000);

  useEffect(() => {
    setOrigin(window.location.origin);
    refresh();
    measureClockOffset().then(setClockOffset);
  }, [refresh]);

  const run = useCallback(
    async (fn: string, args: Record<string, unknown>) => {
      setBusy(true);
      setError(null);
      try {
        const { error } = await createClient().rpc(fn, args);
        if (error) throw error;
        ping();
        await refresh();
      } catch (e) {
        setError(friendlyError(e));
      } finally {
        setBusy(false);
      }
    },
    [ping, refresh],
  );

  const total = game.questions.length;
  // A test: no speed points, ranking, music or podium.
  const test = Boolean(game.test_mode);
  const question = game.current_index >= 0 ? game.questions[game.current_index] : null;
  const limit = question ? questionLimit(game, game.current_index) : game.time_limit;
  const { remaining, leadIn, ready, elapsedMs } = useQuestionClock(game.question_started_at, limit, game.status === "question", clockOffset);
  const answers = answerSet.index === game.current_index ? answerSet.list : [];
  const answersLoaded = answerSet.index === game.current_index;
  const everyoneAnswered = answersLoaded && players.length > 0 && answers.length >= players.length;
  const showScoreboard = game.status === "reveal" && scoreboardFor === game.current_index;
  const isLast = game.current_index + 1 >= total;

  // The vote is shown without its solution until the teacher moves on.
  const discuss = game.status === "question" && heldFor === game.current_index && !!question && !question.first_votes;
  const worthDiscussing =
    revoteOn &&
    !test &&
    (question?.type === "multiple_choice" || question?.type === "true_false") &&
    !question.first_votes &&
    answers.length >= 2 &&
    answers.filter((a) => a.is_correct).length < answers.length * DISCUSS_BELOW &&
    // Only databases with migration 0018 can open a question again.
    answers.some((a) => "streak_before" in a);

  // Reveal automatically when time is up, or a moment after every player has
  // answered (so the last answer can land before the screen changes).
  const answeringOpen = game.status === "question" && ready && leadIn === 0;
  const timeUp = answeringOpen && answersLoaded && remaining <= 0;
  const revealNow = useCallback(() => {
    if (revealedFor.current === game.current_index || discuss) return;
    if (worthDiscussing) return setHeldFor(game.current_index);
    revealedFor.current = game.current_index;
    run("host_reveal", { p_game_id: game.id, p_index: game.current_index });
  }, [game.current_index, game.id, run, discuss, worthDiscussing]);
  // `run` changes on every render, so the timers below read it from a ref
  // (otherwise each re-render would cancel the pending reveal).
  const revealRef = useRef(revealNow);
  revealRef.current = revealNow;
  useEffect(() => {
    if (timeUp) revealRef.current();
  }, [timeUp]);
  useEffect(() => {
    if (!answeringOpen || !everyoneAnswered) return;
    const id = window.setTimeout(() => revealRef.current(), 1200);
    return () => window.clearTimeout(id);
  }, [answeringOpen, everyoneAnswered, game.current_index]);

  // ---------------- Sounds ----------------
  const prevPlayers = useRef(0);
  useEffect(() => {
    if (game.status === "lobby" && players.length > prevPlayers.current && prevPlayers.current > 0) sounds.join();
    prevPlayers.current = players.length;
  }, [players.length, game.status]);

  useEffect(() => {
    if (game.status !== "lobby") {
      stopMusic();
      return;
    }
    // Browsers only allow audio after a click, so start on the first one.
    const start = () => startMusic(winter);
    start();
    window.addEventListener("pointerdown", start, { once: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      stopMusic();
    };
  }, [game.status, winter]);

  const answering = answeringOpen && !discuss;
  // Quiet music while the class thinks; it makes room for the last ticks.
  const thinking = answering && remaining > 5 && !test;
  useEffect(() => {
    if (!thinking) return;
    const begin = window.setTimeout(startThinking, 700);
    const off = onSoundChange((on) => on && startThinking());
    return () => {
      window.clearTimeout(begin);
      off();
      stopMusic();
    };
  }, [thinking, game.current_index]);
  const isDouble = !test && question?.points === 2 && question?.type !== "poll" && !question.first_votes;
  useEffect(() => {
    if (game.status === "question" && leadIn > 0 && !isDouble) sounds.tick();
  }, [game.status, leadIn, isDouble]);
  // Double points get their own drum roll at the start of the lead-in.
  useEffect(() => {
    if (game.status === "question" && ready && leadIn > 0 && isDouble) sounds.double();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per question
  }, [game.status, game.current_index, ready, isDouble]);
  useEffect(() => {
    if (answering) sounds.question();
  }, [answering, game.current_index]);
  useEffect(() => {
    if (answering && remaining > 0 && remaining <= 5) sounds.tick(remaining <= 3);
  }, [answering, remaining]);
  useEffect(() => {
    if (game.status === "reveal") sounds.reveal();
  }, [game.status, game.current_index]);

  // Podium: show 3rd, then 2nd, then 1st place.
  useEffect(() => {
    if (game.status !== "finished" || test) return;
    setPodiumStep(0);
    const timers = [1, 2, 3].map((step) =>
      window.setTimeout(() => {
        setPodiumStep(step);
        if (step === 3) return sounds.fanfare();
        sounds.place(step);
        if (step === 2) sounds.drumroll(1.4);
      }, 600 + step * 1500),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [game.status, test]);

  const counts = useMemo(() => {
    const c = new Array(question?.options.length ?? 0).fill(0) as number[];
    answers.forEach((a) => {
      (a.option_indexes?.length ? a.option_indexes : [a.option_index]).forEach((i) => {
        if (i >= 0 && i < c.length) c[i] += 1;
      });
    });
    return c;
  }, [answers, question]);
  const maxCount = Math.max(1, ...counts);
  const rightCount = answers.filter((a) => a.is_correct === true).length;
  // Everyone here answered, and everyone was right.
  const perfect = game.status === "reveal" && answersLoaded && question?.type !== "poll" && players.length > 1 && rightCount >= players.length;
  useEffect(() => {
    if (perfect) sounds.cheer();
  }, [perfect, game.current_index]);

  // Rank each player had before this question, to show who moved up.
  const previousRank = useMemo(() => {
    const before = players
      .map((p) => ({ id: p.id, score: p.score - (answers.find((a) => a.player_id === p.id)?.points ?? 0) }))
      .sort((x, y) => y.score - x.score);
    return new Map(before.map((p, i) => [p.id, i]));
  }, [players, answers]);

  // Earned badges on the scoreboard: leader, on fire, fastest right answer, big climb.
  const fastestId = useMemo(() => {
    const right = answers.filter((a) => a.is_correct === true && a.points > 0).sort((x, y) => y.points - x.points);
    return right[0]?.player_id ?? null;
  }, [answers]);
  const fastest = players.find((p) => p.id === fastestId);
  const badgesFor = useCallback(
    (p: LivePlayer, i: number) =>
      liveBadges({
        rank: i === 0 && p.score > 0 ? 1 : null,
        streak: p.streak,
        fastest: p.id === fastestId,
        climbed: game.current_index > 0 ? (previousRank.get(p.id) ?? i) - i : 0,
      }),
    [fastestId, previousRank, game.current_index],
  );
  // The finish line of the race: the best score the whole quiz allows.
  const finishScore = useMemo(
    () => game.questions.reduce((sum, q) => sum + (q.type === "poll" ? 0 : 1000 * (q.points ?? 1)), 0),
    [game.questions],
  );
  const [boardView, setBoardView] = useState<"race" | "list">("race");
  useEffect(() => {
    if (localStorage.getItem("quizzo-board-view") === "list") setBoardView("list");
  }, []);
  const toggleBoardView = useCallback(() => {
    setBoardView((v) => {
      const next = v === "race" ? "list" : "race";
      try {
        localStorage.setItem("quizzo-board-view", next);
      } catch {}
      return next;
    });
  }, []);

  const correctSet = useMemo(() => correctIndexes(question), [question]);
  const selectAll = isSelectAllQuestion(question);
  const firstVotes = question?.first_votes;
  const poll = question?.type === "poll";
  const ordering = question?.type === "ordering";
  const written = question?.type === "short_answer";
  const groups = useMemo(() => (written ? groupWritten(answers.map((a) => ({ text: a.answer_text, is_correct: a.is_correct }))) : []), [answers, written]);
  const joinUrl = origin ? `${origin.replace(/^https?:\/\//, "")}/join` : "/join";

  const start = useCallback(() => run("host_next", { p_game_id: game.id, p_from_index: -1 }), [run, game.id]);
  // The scoreboard stays up until the server moves on: it is tied to the
  // question index, so it goes away by itself when the next question starts
  // (clearing it here flashed the previous answer chart for a moment).
  const next = useCallback(() => {
    run("host_next", { p_game_id: game.id, p_from_index: game.current_index });
  }, [run, game.id, game.current_index]);
  const reveal = useCallback(
    () => run("host_reveal", { p_game_id: game.id, p_index: game.current_index }),
    [run, game.id, game.current_index],
  );

  const addTime = useCallback(
    () => run("host_add_time", { p_game_id: game.id, p_index: game.current_index, p_seconds: 10 }),
    [run, game.id, game.current_index],
  );

  const revote = useCallback(
    () => run("host_revote", { p_game_id: game.id, p_index: game.current_index }),
    [run, game.id, game.current_index],
  );

  // The main button for the current screen (also on Space / Enter / →).
  const primary = useMemo(() => {
    if (game.status === "lobby") return players.length > 0 ? start : null;
    if (game.status === "question") return leadIn > 0 ? null : discuss ? revote : reveal;
    if (game.status === "reveal") {
      if (isLast || showScoreboard || test) return next;
      return () => setScoreboardFor(game.current_index);
    }
    return null;
  }, [game.status, game.current_index, players.length, leadIn, isLast, showScoreboard, test, start, reveal, next, discuss, revote]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(el.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === " " || e.key === "Enter" || e.key === "ArrowRight") && primary && !busy) {
        e.preventDefault();
        primary();
      } else if ((e.key === "t" || e.key === "T") && game.status === "question" && !discuss && !busy) {
        addTime();
      } else if (e.key === "m" || e.key === "M") {
        setSoundEnabled(!soundEnabled());
      } else if ((e.key === "g" || e.key === "G") && showScoreboard) {
        toggleBoardView();
      } else if (e.key === "r" || e.key === "R") {
        toggleInteractive();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [primary, busy, addTime, discuss, game.status, showScoreboard, toggleBoardView, toggleInteractive]);

  async function hostAgain() {
    if (!game.quiz_id) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("host_create_game", { p_quiz_id: game.quiz_id, p_time_limit: game.time_limit });
    if (!error && game.theme) await createClient().rpc("host_set_theme", { p_game_id: data as string, p_theme: game.theme });
    if (!error && test) await createClient().rpc("host_set_test_mode", { p_game_id: data as string, p_enabled: true });
    if (!error && game.class_id) await createClient().rpc("host_set_class", { p_game_id: data as string, p_class_id: game.class_id });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    router.push(`/live/host/${data as string}`);
  }

  const setOption = (args: Record<string, unknown>) => run("host_set_options", { p_game_id: game.id, ...args });
  const poolSize = game.question_pool?.length ?? game.questions.length;
  const toggleClass = (on: boolean) =>
    cn(
      "inline-flex h-11 items-center gap-2 rounded-xl border-2 px-3.5 text-[15px] font-bold transition-colors",
      on ? "border-lime-300 bg-lime-300/15 text-white" : "border-white/10 bg-white/[0.06] text-white/75 hover:text-white",
    );

  return (
    <Stage theme={game.theme}>
      <ConnectionNotice lost={lost} />
      <CheerLayer gameId={game.id} players={players} enabled={interactive && !test && game.status !== "lobby"} />
      <header className="flex h-16 festive:h-20 festive:pt-5 items-center justify-between gap-4 border-b border-white/[0.06] px-4 sm:px-8">
        <Brand light />
        <p className="hidden min-w-0 truncate text-sm font-medium text-muted md:block">{game.quiz_title}</p>
        <div className="flex items-center gap-1.5 sm:gap-2">
          {game.status !== "finished" && (
            <span className="mr-1 hidden rounded-md bg-white/[0.06] px-2 py-1 font-mono text-sm font-semibold tracking-widest text-white ring-1 ring-inset ring-white/10 sm:inline">
              {game.code}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-sm font-medium text-fg ring-1 ring-inset ring-white/10">
            <Users className="h-4 w-4 text-white/70" aria-hidden /> {players.length}
          </span>
          {game.status !== "finished" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOption({ p_locked: !game.locked })}
              disabled={busy}
              title={game.locked ? "Hape: lejo lojtarë të rinj" : "Kyçe: mos lejo lojtarë të rinj"}
              aria-pressed={game.locked}
            >
              {game.locked ? <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden /> : <LockOpen className="h-3.5 w-3.5" aria-hidden />}
              <span className="hidden lg:inline">{game.locked ? "E kyçur" : "Kyç"}</span>
            </Button>
          )}
          <SoundToggle />
          {fullscreen.supported && (
            <Button
              variant="ghost"
              size="sm"
              onClick={fullscreen.toggle}
              title={fullscreen.active ? "Dil nga ekrani i plotë (F)" : "Ekran i plotë (F)"}
            >
              {fullscreen.active ? <Minimize className="h-3.5 w-3.5" aria-hidden /> : <Maximize className="h-3.5 w-3.5" aria-hidden />}
              <span className="hidden lg:inline">{fullscreen.active ? "Dil" : "Ekran i plotë"}</span>
            </Button>
          )}
          {game.status !== "finished" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setConfirmEnd(true);
              }}
              disabled={busy}
            >
              <Square className="h-3.5 w-3.5" aria-hidden /> <span className="hidden sm:inline">Mbyll lojën</span>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6 lg:py-6">
        {error && (
          <Alert tone="error" className="mb-4">
            {error}
          </Alert>
        )}

        <ConfirmDialog
          open={confirmEnd}
          title="Ta mbyll lojën?"
          description={test ? "Testi mbaron për të gjithë. Ruhen përgjigjet e deritanishme." : "Loja mbaron për të gjithë dhe shfaqet podiumi me pikët e deritanishme."}
          confirmLabel="Mbyll lojën"
          loading={busy}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={async () => {
            await run("host_end_game", { p_game_id: game.id });
            setConfirmEnd(false);
          }}
        />

        {/* ---------------- Lobby ---------------- */}
        {game.status === "lobby" && (
          <div className="flex flex-1 flex-col gap-4">
            <section className="rounded-[32px] border-2 border-white/10 bg-ink/50 p-5 shadow-2xl shadow-black/20 sm:p-6">
              <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
                <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
                  {origin && (
                    <JoinQrCode url={`${origin}/join?code=${game.code}`} size={176} />
                  )}
                  <div className="text-center sm:text-left">
                    <p className="text-lg text-white/85">
                      Skano kodin, ose shko te <span className="whitespace-nowrap rounded-lg bg-white px-2.5 py-1 font-display font-bold text-ink">{joinUrl}</span>
                    </p>
                    <p className="mt-4 font-display text-lg font-semibold text-lime-300">Kodi i lojës</p>
                    <p className="font-display text-7xl font-bold leading-none tracking-[0.1em] tabular-nums text-white xl:text-8xl">{game.code}</p>
                    {test && (
                      <p className="mr-2 mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-ink">
                        <GraduationCap className="h-4 w-4" aria-hidden /> Test: pa renditje, shpejtësia nuk ndikon
                      </p>
                    )}
                    {game.locked && (
                      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1 text-sm font-bold text-[#2a1800]">
                        <Lock className="h-3.5 w-3.5" aria-hidden /> E kyçur: askush i ri nuk mund të hyjë
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-3">
                  <FestiveGreeting className="font-display text-lg font-semibold text-[#ffd23f]" />
                  <Button variant="accent" size="lg" className="h-16 px-10 text-2xl" onClick={start} loading={busy} disabled={players.length === 0}>
                    {!busy && <Play className="h-6 w-6 fill-current" aria-hidden />} {test ? "Fillo testin" : "Fillo lojën"}
                  </Button>
                  <button type="button" className={toggleClass(showOptions)} aria-expanded={showOptions} onClick={() => setShowOptions((o) => !o)}>
                    <SlidersHorizontal className="h-4 w-4" aria-hidden /> Cilësimet
                  </button>
                </div>
              </div>
              {showOptions && (
              <div className="mt-5 flex animate-enter flex-wrap items-center justify-center gap-2.5 border-t-2 border-white/10 pt-5">
                <label className="inline-flex items-center gap-2 text-[15px] font-bold text-white/80">
                  <Palette className="h-4 w-4" aria-hidden /> Tema
                  <select
                    value={game.theme ?? ""}
                    onChange={(e) => run("host_set_theme", { p_game_id: game.id, p_theme: e.target.value || null })}
                    disabled={busy}
                    className="h-11 rounded-xl border-2 border-white/10 bg-white/[0.06] px-2 text-fg"
                    title="Pamja e lojës në ekran dhe në telefona"
                  >
                    <option value="">Sipas stinës</option>
                    <option value="winter">Festat e dimrit</option>
                    <option value="classic">Klasike</option>
                  </select>
                </label>
                <label className="inline-flex items-center gap-2 text-[15px] font-bold text-white/80">
                  <Timer className="h-4 w-4" aria-hidden /> Koha bazë
                  <select
                    value={game.time_limit}
                    onChange={(e) => setOption({ p_time_limit: Number(e.target.value) })}
                    disabled={busy}
                    className="h-11 rounded-xl border-2 border-white/10 bg-white/[0.06] px-2 text-fg"
                    title="Për pyetjet që nuk kanë kohën e tyre"
                  >
                    {[...new Set([...TIME_LIMITS, game.time_limit])].sort((x, y) => x - y).map((t) => (
                      <option key={t} value={t}>
                        {t} sekonda
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-2 text-[15px] font-bold text-white/80">
                  <ListOrdered className="h-4 w-4" aria-hidden /> Pyetjet
                  <select
                    value={game.question_pool && game.questions.length < game.question_pool.length ? game.questions.length : ""}
                    onChange={(e) => run("host_set_question_count", { p_game_id: game.id, p_count: e.target.value ? Number(e.target.value) : null })}
                    disabled={busy}
                    className="h-11 rounded-xl border-2 border-white/10 bg-white/[0.06] px-2 text-fg"
                    title="Luaj vetëm disa pyetje të zgjedhura rastësisht"
                  >
                    <option value="">Të gjitha ({poolSize})</option>
                    {QUESTION_COUNTS.filter((n) => n < poolSize).map((n) => (
                      <option key={n} value={n}>
                        {n} të rastësishme
                      </option>
                    ))}
                  </select>
                </label>
                {game.test_mode !== undefined && (
                  <button
                    type="button"
                    className={toggleClass(test)}
                    aria-pressed={test}
                    disabled={busy}
                    onClick={() => run("host_set_test_mode", { p_game_id: game.id, p_enabled: !test })}
                    title="Shpejtësia nuk ndikon te pikët dhe nuk shfaqet renditja"
                  >
                    <GraduationCap className="h-4 w-4" aria-hidden /> Mënyra test
                  </button>
                )}
                <button
                  type="button"
                  className={toggleClass(!!game.random_names)}
                  aria-pressed={!!game.random_names}
                  disabled={busy || !!game.class_id}
                  onClick={() => run("host_set_random_names", { p_game_id: game.id, p_enabled: !game.random_names })}
                  title="Lojtarët marrin një emër të rastësishëm në vend që ta shkruajnë vetë"
                >
                  <Dices className="h-4 w-4" aria-hidden /> Emra të rastësishëm
                </button>
                <button
                  type="button"
                  className={toggleClass(game.shuffle_questions)}
                  aria-pressed={game.shuffle_questions}
                  disabled={busy}
                  onClick={() => setOption({ p_shuffle_questions: !game.shuffle_questions })}
                >
                  <Shuffle className="h-4 w-4" aria-hidden /> Përziej pyetjet
                </button>
                <button
                  type="button"
                  className={toggleClass(game.shuffle_answers)}
                  aria-pressed={game.shuffle_answers}
                  disabled={busy}
                  onClick={() => setOption({ p_shuffle_answers: !game.shuffle_answers })}
                >
                  <Shuffle className="h-4 w-4" aria-hidden /> Përziej përgjigjet
                </button>
                {!test && (
                  <button
                    type="button"
                    className={toggleClass(revoteOn)}
                    aria-pressed={revoteOn}
                    onClick={toggleRevote}
                    title="Kur shumë e kanë gabim, klasa diskuton dhe voton edhe një herë para se të shfaqet përgjigjja"
                  >
                    <MessagesSquare className="h-4 w-4" aria-hidden /> Diskuto dhe voto përsëri
                  </button>
                )}
                <button type="button" className={toggleClass(interactive)} aria-pressed={interactive} onClick={toggleInteractive} title="Lëvizjet dhe reagimet nga telefonat (R)">
                  <Smile className="h-4 w-4" aria-hidden /> Lëvizjet dhe reagimet
                </button>
              </div>
              )}
            </section>

            {game.class_id && (
              <MissingStudents gameId={game.id} classId={game.class_id} joined={players.length} label="Ende pa hyrë" className="rounded-2xl bg-ink/50 px-5 py-3 text-white/85" />
            )}

            <Playground gameId={game.id} players={players} interactive={interactive && !test} onKick={(id) => run("host_kick_player", { p_player_id: id })} />
          </div>
        )}

        {/* ---------------- Get ready (lead-in) ---------------- */}
        {game.status === "question" && question && (!ready || leadIn > 0) && isDouble && (
          <DoublePointsLeadIn
            key={`lead-${game.current_index}`}
            label={`Pyetja ${game.current_index + 1} nga ${total}`}
            isLast={isLast && total > 1}
            text={question.text}
            count={ready ? leadIn : null}
          />
        )}
        {game.status === "question" && question && (!ready || leadIn > 0) && !isDouble && (
          <div key={`lead-${game.current_index}`} className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="animate-enter font-display text-xl font-semibold text-lime-300">
              {question.first_votes ? "Votoni përsëri" : `Pyetja ${game.current_index + 1} nga ${total}`}
            </p>
            <div className="mt-3 flex animate-enter flex-wrap items-center justify-center gap-2 [animation-delay:120ms]">
              {isLast && total > 1 && (
                <span className="-rotate-2 rounded-full bg-[#ff6145] px-3 py-0.5 font-display text-sm font-bold text-white">Pyetja e fundit!</span>
              )}
              <PointsBadge points={question.points} poll={question.type === "poll"} />
            </div>
            <h1 className="mt-6 max-w-4xl animate-enter-slow text-4xl font-bold leading-tight text-white [animation-delay:200ms] sm:text-6xl">
              <QuestionText text={question.text} />
            </h1>
            <div className="mt-12 flex h-28 w-28 animate-pop-in items-center justify-center rounded-full bg-lime-300 font-display text-6xl font-bold tabular-nums text-ink shadow-[0_8px_0_0_#4d7c0f] [animation-delay:350ms]">
              <span key={leadIn} className="animate-count">
                {ready ? leadIn : ""}
              </span>
            </div>
          </div>
        )}

        {/* ---------------- Question / reveal ---------------- */}
        {((game.status === "question" && ready && leadIn === 0) || (game.status === "reveal" && !showScoreboard)) && question && (
          <div key={`q-${game.current_index}`} className="flex flex-1 animate-fade-in flex-col">
            {perfect && !showScoreboard && !test && <Confetti count={60} />}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <p className="font-display text-lg font-semibold text-white/80">
                  Pyetja {game.current_index + 1} nga {total}
                </p>
                <PointsBadge points={question.points} poll={poll} />
              </div>
              {discuss ? (
                <span className="animate-pop-in rounded-full bg-amber-300 px-4 py-1.5 font-display font-bold text-[#2a1800]">
                  Mendime të ndryshme · {answers.length} {answers.length === 1 ? "votë" : "vota"}
                </span>
              ) : game.status === "question" ? (
                <div className="flex items-center gap-3">
                  <AnsweredPill
                    answered={answers.length}
                    total={players.length}
                    waiting={players.filter((p) => !answers.some((a) => a.player_id === p.id)).map((p) => p.nickname)}
                  />
                  <TimerRing key={game.question_started_at ?? ""} limit={limit} elapsedMs={elapsedMs} remaining={remaining} />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {fastest && !poll && !test && (
                    <span className="hidden animate-enter items-center gap-2 rounded-full bg-ink/70 py-1 pl-1.5 pr-3.5 font-display text-sm font-semibold text-white ring-1 ring-inset ring-white/15 [animation-delay:900ms] md:inline-flex">
                      <PlayerAvatar avatar={fastest.avatar} nickname={fastest.nickname} size="xs" />
                      <span className="max-w-40 truncate">⚡ {fastest.nickname}, më i shpejti</span>
                    </span>
                  )}
                  {firstVotes && answersLoaded && (
                    <span className="animate-enter rounded-full bg-amber-300 px-3.5 py-1.5 font-display text-sm font-bold text-[#2a1800] [animation-delay:500ms]">
                      Para diskutimit: {firstVotes.right} nga {firstVotes.answered}
                    </span>
                  )}
                  {perfect && !test ? (
                    <span className="animate-pop-in rounded-full bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] px-3.5 py-1.5 font-display text-sm font-bold text-[#2a1800] [animation-delay:500ms]">
                      Të gjithë e qëlluan! 🎉
                    </span>
                  ) : !poll && answersLoaded && (
                    <span className="animate-enter rounded-full bg-ink/70 px-3.5 py-1.5 font-display text-sm font-semibold text-white ring-1 ring-inset ring-white/15 [animation-delay:500ms]">
                      {firstVotes && "Tani: "}{rightCount} nga {answers.length} e qëlluan
                    </span>
                  )}
                  <span className="animate-pop-in rounded-full bg-lime-300 px-4 py-1.5 font-display font-bold text-ink">
                    {poll ? "Rezultatet e sondazhit" : ordering ? "Radha e saktë" : correctSet.length > 1 && !written ? "Përgjigjet e sakta" : "Përgjigja e saktë"}
                  </span>
                </div>
              )}
            </div>

            <h1
              className={cn(
                "mt-4 animate-enter rounded-3xl bg-white px-6 py-5 text-center text-3xl font-bold leading-tight text-ink shadow-[0_6px_0_0_rgb(0_0_0/0.25)] lg:text-[2.75rem]",
                isDouble && game.status === "question" && "relative animate-gold-glow",
              )}
            >
              <QuestionText text={question.text} />
            </h1>
            {game.status === "reveal" && (
              <Explanation variant="stage" text={question.explanation} className="mx-auto mt-3 w-full max-w-3xl animate-enter text-lg" />
            )}
            {ordering && game.status === "question" && (
              <p className="mt-3 animate-enter self-center rounded-full bg-lime-300 px-4 py-1 text-center font-display text-lg font-bold text-ink [animation-delay:150ms]">
                Vendosini në radhën e duhur
              </p>
            )}
            {discuss && (
              <p className="mt-3 flex animate-enter items-center gap-3 self-center rounded-2xl bg-amber-300 px-6 py-3 text-center font-display text-2xl font-bold text-[#2a1800]">
                <MessagesSquare className="h-7 w-7 shrink-0" aria-hidden /> Diskutoni me shokun pranë: pse e zgjodhe atë përgjigje?
              </p>
            )}
            {selectAll && (
              <p className="mt-3 animate-enter self-center rounded-full bg-lime-300 px-4 py-1 text-center font-display text-lg font-bold text-ink [animation-delay:150ms]">
                Zgjidhni të gjitha përgjigjet e sakta
              </p>
            )}

            <div className="mt-4 flex min-h-0 flex-1 items-stretch gap-5">
              {question.image_url && (
                <div className="hidden flex-1 animate-enter items-center justify-center [animation-delay:120ms] md:flex">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={question.image_url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="max-h-60 w-full rounded-3xl border-4 border-white/90 bg-black/20 object-contain"
                  />
                </div>
              )}
              {game.status === "reveal" && written ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
                  <p className="animate-pop-in rounded-3xl bg-lime-300 px-8 py-4 text-center font-display text-4xl font-bold text-ink shadow-[0_6px_0_0_#4d7c0f] sm:text-5xl">{question.options[0]}</p>
                  <WrittenAnswers key={game.current_index} stage groups={groups} busy={busy} onMark={(text, right) => run("host_mark_written", { p_game_id: game.id, p_index: game.current_index, p_text: text, p_right: right })} />
                </div>
              ) : game.status === "reveal" && ordering ? (
                <ol className="flex flex-1 flex-col justify-center gap-2.5" aria-label="Radha e saktë">
                  {correctSet.map((option, place) => (
                    <li
                      key={option}
                      className={cn("flex min-h-14 animate-enter items-center gap-4 rounded-2xl px-4 py-2 font-display text-2xl font-semibold", ANSWER_STYLES[option].tile, ANSWER_STYLES[option].text)}
                      style={{ animationDelay: `${200 + place * 350}ms` }}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-2xl font-bold tabular-nums text-ink">{place + 1}</span>
                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{question.options[option]}</span>
                      <span className="shrink-0 rounded-full bg-black/25 px-3 py-1 text-base tabular-nums text-white">
                        {answers.filter((a) => a.option_indexes?.[place] === option).length} nga {answers.length} në vend
                      </span>
                    </li>
                  ))}
                </ol>
              ) : game.status === "reveal" || discuss ? (
                <div className="flex flex-1 items-end justify-center gap-3 sm:gap-5" aria-label="Sa u përgjigjën për secilën">
                  {question.options.map((option, i) => (
                    <div
                      key={i}
                      className={cn(
                        "motion-transition flex w-20 flex-col items-center transition-opacity duration-700 sm:w-24",
                        !discuss && !poll && !correctSet.includes(i) && "opacity-40",
                      )}
                    >
                      <span
                        className="mb-1.5 flex animate-enter items-center gap-1 font-display text-2xl font-bold tabular-nums text-white"
                        style={{ animationDelay: `${450 + i * 120}ms` }}
                      >
                        {!discuss && correctSet.includes(i) && <Check className="h-6 w-6 text-lime-300" strokeWidth={3.5} aria-label="Përgjigja e saktë" />}
                        {counts[i]}
                      </span>
                      <div
                        className={cn(
                          "motion-transition flex w-full origin-bottom animate-grow items-start justify-center rounded-t-xl pt-2 transition-[height] duration-1000",
                          "ease-[cubic-bezier(0.22,1,0.36,1)]",
                          ANSWER_STYLES[i].tile.split(" ")[0],
                          ANSWER_STYLES[i].text,
                        )}
                        style={{ height: `${Math.max(40, (counts[i] / maxCount) * 140)}px`, animationDelay: `${150 + i * 120}ms` }}
                      >
                        <AnswerIcon index={i} className="h-7 w-7 bg-transparent" />
                      </div>
                      {firstVotes && !discuss && (
                        <span className="mt-1.5 animate-fade-in whitespace-nowrap text-sm font-semibold tabular-nums text-white/80 [animation-delay:900ms]">më parë {firstVotes.counts[i] ?? 0}</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : test ? (
                <div className="flex-1" />
              ) : (
                <AnsweredCrowd players={players} answers={answers} />
              )}
            </div>

            {written ? (
              game.status === "question" && (
                <p className="mt-4 flex animate-enter items-center justify-center gap-3 self-center rounded-2xl bg-ink/60 px-6 py-4 text-center font-display text-2xl font-semibold text-white ring-1 ring-inset ring-white/15">
                  <PenLine className="h-7 w-7 text-lime-300" aria-hidden /> Shkruajeni përgjigjen në telefon
                </p>
              )
            ) : ordering && game.status === "reveal" ? null : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {question.options.map((option, i) => {
                const isCorrect = correctSet.includes(i);
                const revealed = game.status === "reveal";
                return (
                  <div
                    key={i}
                    className={cn(
                      "motion-transition relative flex min-h-20 animate-enter items-center gap-4 overflow-hidden rounded-2xl px-5 py-3 font-display text-2xl font-semibold transition-[filter,transform,box-shadow] duration-700 sm:text-3xl",
                      "ease-[cubic-bezier(0.22,1,0.36,1)]",
                      ANSWER_STYLES[i].tile,
                      ANSWER_STYLES[i].text,
                      revealed && !poll && !isCorrect && "brightness-[0.45] saturate-[0.5]",
                      revealed && !poll && isCorrect && "scale-[1.02] ring-4 ring-white/85",
                    )}
                    style={{ animationDelay: `${150 + i * 90}ms` }}
                  >
                    <AnswerIcon index={i} className="h-12 w-12" iconClassName="h-7 w-7" />
                    <span className={cn("min-w-0 flex-1 break-words", ordering && "whitespace-pre-wrap")}>{optionLabel(option)}</span>
                    {revealed && isCorrect && (
                      <span className="flex h-11 w-11 shrink-0 animate-pop-in items-center justify-center rounded-full bg-white text-ink [animation-delay:300ms]">
                        <Check className="h-7 w-7" strokeWidth={3.5} aria-label="Përgjigja e saktë" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              {discuss ? (
                <>
                  <Button variant="secondary" size="lg" onClick={reveal} disabled={busy}>
                    <Eye className="h-4 w-4" aria-hidden /> Shfaq përgjigjen
                  </Button>
                  <Button variant="accent" size="lg" onClick={revote} loading={busy}>
                    {!busy && <RotateCcw className="h-5 w-5" strokeWidth={3} aria-hidden />} Votoni përsëri
                  </Button>
                </>
              ) : game.status === "question" ? (
                <>
                  <Button variant="secondary" onClick={addTime} disabled={busy || remaining <= 0 || remaining >= limit} title="Jepu të gjithëve 10 sekonda më shumë (T)">
                    <Timer className="h-4 w-4" aria-hidden /> +10 sek
                  </Button>
                  <Button variant="secondary" onClick={reveal} disabled={busy}>
                    <Eye className="h-4 w-4" aria-hidden /> Shfaq përgjigjen
                  </Button>
                </>
              ) : isLast ? (
                <Button variant="accent" size="lg" onClick={next} loading={busy}>
                  {!busy && (test ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden /> : <Trophy className="h-5 w-5" aria-hidden />)} {test ? "Mbyll testin" : "Shfaq podiumin"}
                </Button>
              ) : test ? (
                <Button variant="accent" size="lg" onClick={next} loading={busy}>
                  Pyetja tjetër {!busy && <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />}
                </Button>
              ) : (
                <Button variant="accent" size="lg" onClick={() => setScoreboardFor(game.current_index)}>
                  Renditja <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ---------------- Scoreboard ---------------- */}
        {showScoreboard && (
          <div key={`board-${game.current_index}`} className="flex flex-1 flex-col items-center">
            <p className="animate-enter font-display text-lg font-semibold text-lime-300">
              Pas pyetjes {game.current_index + 1} nga {total}
            </p>
            <div className="mt-1 flex animate-enter items-center gap-3 [animation-delay:80ms]">
              <h1 className="text-5xl font-bold text-white">{boardView === "race" ? "Gara" : "Renditja"}</h1>
              <button
                type="button"
                onClick={toggleBoardView}
                className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white/80 ring-1 ring-inset ring-white/15 hover:bg-white/15"
                title="Ndërro pamjen (G)"
              >
                {boardView === "race" ? "Shfaq listën" : "Shfaq garën"}
              </button>
            </div>
            {boardView === "race" ? (
              <div className="mt-9 flex w-full justify-center">
                <RaceTrack
                  finishScore={finishScore}
                  more={Math.max(0, players.length - 8)}
                  runners={players.slice(0, 8).map((p, i) => {
                    const gained = answers.find((x) => x.player_id === p.id)?.points ?? 0;
                    return { id: p.id, nickname: p.nickname, avatar: p.avatar, score: p.score, before: p.score - gained, gained, badges: badgesFor(p, i) };
                  })}
                />
              </div>
            ) : (
            <ol className="mt-8 w-full max-w-3xl space-y-2.5">
              {players.slice(0, 5).map((p, i) => {
                const a = answers.find((x) => x.player_id === p.id);
                return (
                  <li
                    key={p.id}
                    className={cn(
                      "flex animate-enter items-center gap-4 rounded-2xl px-5 py-4 font-display text-xl shadow-[0_5px_0_0_rgb(0_0_0/0.25)]",
                      i === 0 ? "bg-lime-300 text-ink" : "bg-white text-ink",
                    )}
                    style={{ animationDelay: `${200 + i * 130}ms` }}
                  >
                    <span className="w-7 text-center font-bold text-ink/50">{i + 1}</span>
                    <PlayerAvatar avatar={p.avatar} nickname={p.nickname} badges={badgesFor(p, i)} size="sm" badgeDelayMs={800 + i * 130} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.nickname}</span>
                    {a && a.points > 0 && (
                      <span className="animate-fade-in text-lg font-semibold text-[#0b7469]" style={{ animationDelay: `${600 + i * 130}ms` }}>
                        +{a.points}
                      </span>
                    )}
                    <span className="w-24 text-right font-bold tabular-nums">
                      <CountUp from={p.score - (a?.points ?? 0)} to={p.score} delay={500 + i * 130} />
                    </span>
                  </li>
                );
              })}
            </ol>
            )}
            {players.length === 0 && <p className="mt-8 text-muted">Nuk ka mbetur asnjë lojtar.</p>}
            <div className="mt-5 animate-fade-in [animation-delay:900ms]">
              <Button variant="accent" size="lg" onClick={next} loading={busy}>
                Pyetja tjetër {!busy && <ArrowRight className="h-5 w-5" strokeWidth={3} aria-hidden />}
              </Button>
            </div>
          </div>
        )}

        {/* ---------------- Finished ---------------- */}
        {game.status === "finished" && test && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-ink">
              <GraduationCap className="h-11 w-11" aria-hidden />
            </span>
            <h1 className="mt-5 text-5xl font-bold text-white">Testi mbaroi</h1>
            <p className="mt-2 text-lg text-white/75">{game.quiz_title}</p>
            <p className="mt-5 max-w-md text-lg text-white/90">
              Secili sheh rezultatin dhe gabimet e veta në telefon. Notat dhe përgjigjet e klasës janë te raporti.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Link href={`/reports/${game.id}`} className={buttonClasses("accent", "lg")}>
                <BarChart3 className="h-5 w-5" aria-hidden /> Shiko raportin
              </Link>
              {game.quiz_id && (
                <Button variant="secondary" size="lg" onClick={hostAgain} loading={busy}>
                  {!busy && <RotateCcw className="h-4 w-4" aria-hidden />} Përsërite testin
                </Button>
              )}
              <Link href="/dashboard" className={buttonClasses("secondary", "lg")}>
                <LayoutDashboard className="h-4 w-4" aria-hidden /> Kryefaqja
              </Link>
            </div>
          </div>
        )}
        {game.status === "finished" && !test && (
          <div className="flex flex-1 flex-col items-center">
            {podiumStep >= 3 && players.length > 0 && <Confetti />}
            {podiumStep >= 3 && players.length > 0 && winter && <Fireworks />}
            <p className="animate-enter font-display text-lg font-semibold text-lime-300">Loja mbaroi!</p>
            <h1 className="mt-1 animate-enter text-5xl font-bold text-white [animation-delay:100ms]">Podiumi</h1>
            <p className="mt-1 text-white/75">{game.quiz_title}</p>
            {winter && <FestiveGreeting className="mt-2 font-display text-xl font-semibold text-[#ffd23f]" />}

            {players.length === 0 ? (
              <p className="mt-10 text-muted">Askush nuk e luajti këtë lojë.</p>
            ) : (
              <>
                <div className="mt-10 flex w-full max-w-2xl items-end justify-center gap-3 sm:gap-5">
                  {[1, 0, 2].map((place) => {
                    const p = players[place];
                    if (!p) return null;
                    const shown = podiumStep >= 3 - place;
                    const heights = ["h-52", "h-36", "h-28"];
                    const colors = ["bg-[#ffbf1f]", "bg-[#dcd3f0]", "bg-[#ff9a6b]"];
                    return (
                      <div key={place} className="flex max-w-56 flex-1 flex-col items-center">
                        <div
                          className={cn(
                            "motion-transition flex w-full flex-col items-center transition-all delay-300 duration-1000",
                            "ease-[cubic-bezier(0.22,1,0.36,1)]",
                            shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
                          )}
                        >
                          {place === 0 && <Crown className="mb-2 h-9 w-9 fill-[#ffbf1f] text-[#ffbf1f]" aria-hidden />}
                          {p.avatar && (
                            <span className={cn("block", place === 0 ? "w-24 sm:w-32" : "w-20 sm:w-24", shown && "arms-up")}>
                              <Animal avatar={p.avatar} view="body" mood="happy" className={cn("block h-auto w-full", shown && "animate-party")} />
                            </span>
                          )}
                          <p className="w-full truncate text-center font-display text-xl font-bold text-white sm:text-2xl">{p.nickname}</p>
                          <p className="font-bold tabular-nums text-white/70">{p.score} pikë</p>
                        </div>
                        <div
                          className={cn(
                            "motion-transition relative mt-2 flex w-full items-start justify-center overflow-hidden rounded-t-2xl pt-3 font-display text-4xl font-bold text-ink shadow-[inset_0_-8px_0_0_rgb(0_0_0/0.12)] transition-all duration-1000",
                            "ease-[cubic-bezier(0.22,1,0.36,1)]",
                            shown ? heights[place] : "h-4",
                            winter ? ["bg-[#e3263a]", "bg-[#1a8f55]", "bg-[#3b82f6]"][place] : colors[place],
                          )}
                        >
                          {/* In winter the podium is three wrapped gifts. */}
                          {winter && <span aria-hidden className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-[#ffe9b0]" />}
                          {winter && <span aria-hidden className="absolute inset-x-0 top-16 h-5 bg-[#ffe9b0]" />}
                          {shown && (
                            <span className={cn("relative animate-pop-in [animation-delay:500ms]", winter && "-mt-1 flex h-12 w-12 items-center justify-center rounded-full bg-white text-3xl")}>{place + 1}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {players.length > 3 && podiumStep >= 3 && (
                  <ol className="mt-8 w-full max-w-2xl space-y-2" start={4}>
                    {players.slice(3).map((p, i) => (
                      <li
                        key={p.id}
                        className="flex animate-enter items-center gap-4 rounded-xl bg-white/10 px-4 py-2.5 font-display text-lg"
                        style={{ animationDelay: `${600 + i * 100}ms` }}
                      >
                        <span className="w-6 text-center font-semibold text-muted">{i + 4}</span>
                        <PlayerAvatar avatar={p.avatar} nickname={p.nickname} size="sm" />
                        <span className="min-w-0 flex-1 truncate">{p.nickname}</span>
                        <span className="font-semibold tabular-nums">{p.score}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {podiumStep >= 3 && (
                  <AwardsCeremony gameId={game.id} players={players} totalQuestions={Math.max(1, game.current_index + 1)} />
                )}
              </>
            )}

            <div className="mt-10 flex flex-wrap justify-center gap-2">
              {game.quiz_id && (
                <Button onClick={hostAgain} loading={busy}>
                  {!busy && <RotateCcw className="h-4 w-4" aria-hidden />} Luaj përsëri
                </Button>
              )}
              <Link href={`/reports/${game.id}`} className={buttonClasses("secondary")}>
                <BarChart3 className="h-4 w-4" aria-hidden /> Shiko raportin
              </Link>
              <Link href="/dashboard" className={buttonClasses("secondary")}>
                <LayoutDashboard className="h-4 w-4" aria-hidden /> Kryefaqja
              </Link>
            </div>
          </div>
        )}

        {game.status !== "finished" && game.status !== "lobby" && (
          <p className="mt-4 hidden text-center text-[13px] text-white/60 lg:block">Hapësira ose → për të vazhduar · T +10 sekonda{test ? "" : " · G gara/lista · R reagimet"} · F ekran i plotë · M pa zë</p>
        )}
      </main>
    </Stage>
  );
}

/** Fills the stage while the class thinks: each animal hops in once it has answered. */
function AnsweredCrowd({ players, answers }: { players: LivePlayer[]; answers: LiveAnswer[] }) {
  const done = new Set(answers.map((a) => a.player_id));
  const here = players.filter((p) => done.has(p.id));
  const shown = here.slice(0, 24);
  return (
    <div className={cn("flex min-h-28 flex-1 flex-wrap content-end items-end justify-center gap-y-1 self-stretch pb-1", shown.length > 12 ? "calm gap-x-1" : "gap-x-3")} aria-hidden>
      {shown.map((p) => (
        <span key={p.id} className={cn("flex animate-pop-in flex-col items-center", shown.length <= 8 ? "w-24" : shown.length <= 12 ? "w-20" : "w-16")}>
          {p.avatar ? <Animal avatar={p.avatar} view="body" mood="happy" className={cn("block h-auto animate-idle-bob", shown.length > 12 ? "w-9" : "w-[78%]")} /> : <PlayerAvatar nickname={p.nickname} size="md" />}
          <span className={cn("max-w-full truncate font-display font-semibold text-white/90", shown.length > 12 ? "text-[11px]" : "text-sm")}>{p.nickname}</span>
        </span>
      ))}
      {here.length > shown.length && <span className="font-display text-lg font-bold text-white/80">+{here.length - shown.length}</span>}
    </div>
  );
}

/** Compact "answered" counter next to the timer; click it to see who is still thinking. */
function AnsweredPill({ answered, total, waiting }: { answered: number; total: number; waiting: string[] }) {
  const [open, setOpen] = useState(false);
  const pct = total ? Math.min(100, (answered / total) * 100) : 0;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex animate-enter items-center gap-2.5 rounded-full bg-white/10 py-1.5 pl-3 pr-4 text-white ring-1 ring-inset ring-white/15 backdrop-blur-sm hover:bg-white/15"
        aria-label={`${answered} nga ${total} u përgjigjën. Kliko për të parë kush mungon.`}
        title="Kush nuk është përgjigjur ende?"
      >
        <Users className="h-4 w-4 text-white/70" aria-hidden />
        <span className="font-display text-lg font-bold tabular-nums leading-none">
          <span key={answered} className="inline-block animate-pop-in">
            {answered}
          </span>
          <span className="text-white/50">/{total}</span>
        </span>
        <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-white/15 sm:block" aria-hidden>
          <span
            className="motion-transition block h-full rounded-full bg-lime-300 transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${pct}%` }}
          />
        </span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 w-64 animate-enter rounded-2xl bg-white p-3 text-ink shadow-2xl">
          <p className="text-[13px] font-extrabold uppercase tracking-wide text-ink/50">
            {waiting.length ? `Ende po mendojnë (${waiting.length})` : "Të gjithë u përgjigjën!"}
          </p>
          {waiting.length > 0 && (
            <ul className="mt-2 flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
              {waiting.map((name) => (
                <li key={name} className="rounded-full bg-ink/5 px-2.5 py-1 font-display text-[15px] font-semibold">
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The lead-in of a double-points question: a gold stage with a "×2" stamp. */
function DoublePointsLeadIn({ label, isLast, text, count }: { label: string; isLast: boolean; text: string; count: number | null }) {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden text-center">
      {/* Spinning golden rays and a flash when the stamp lands. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center [mask-image:radial-gradient(circle,black_25%,transparent_70%)]">
        <div
          className="aspect-square w-[160vmax] shrink-0 animate-rays-spin opacity-30"
          style={{ background: "repeating-conic-gradient(from 0deg, rgb(255 210 63 / 0.55) 0deg 9deg, transparent 9deg 24deg)" }}
        />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgb(255_200_40/0.35),transparent_60%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 animate-gold-flash bg-[#ffe27a]" />

      <div className="relative flex animate-screen-shake flex-col items-center">
        <p className="animate-enter font-display text-xl font-semibold text-[#ffd23f]">{label}</p>
        {isLast && (
          <span className="mt-2 -rotate-2 rounded-full bg-[#ff6145] px-3 py-0.5 font-display text-sm font-bold text-white">Pyetja e fundit!</span>
        )}
        <div className="mt-2 animate-double-slam select-none">
          <span className="gold-text block font-display text-[9rem] font-bold leading-none drop-shadow-[0_8px_0_rgb(120_53_15/0.6)] sm:text-[12rem]">×2</span>
        </div>
        <p className="-mt-1 -rotate-2 animate-pop-in rounded-2xl bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] px-6 py-1.5 font-display text-3xl font-bold uppercase tracking-wide text-[#2a1800] shadow-[0_6px_0_0_#b45309] [animation-delay:700ms] sm:text-4xl">
          Pikë të dyfishta!
        </p>
        <h1 className="mt-8 max-w-4xl animate-enter-slow text-3xl font-bold leading-tight text-white [animation-delay:900ms] sm:text-5xl">
          <QuestionText text={text} />
        </h1>
        <div className="mt-8 flex h-24 w-24 animate-pop-in items-center justify-center rounded-full bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] font-display text-5xl font-bold tabular-nums text-[#2a1800] shadow-[0_8px_0_0_#b45309] [animation-delay:1000ms]">
          <span key={count ?? "x"} className="animate-count">
            {count ?? ""}
          </span>
        </div>
      </div>
    </div>
  );
}

function PointsBadge({ points, poll, className }: { points?: number | null; poll?: boolean; className?: string }) {
  if (poll)
    return (
      <span className={cn("inline-flex rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-[#2a1800]", className)}>
        Sondazh: pa përgjigje të gabuar
      </span>
    );
  if (points === 2)
    return (
      <span
        className={cn(
          "inline-flex -rotate-2 items-center gap-1 rounded-full bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] px-3 py-0.5 font-display text-sm font-bold text-[#2a1800] shadow-[0_3px_0_0_#b45309]",
          className,
        )}
      >
        ×2 Pikë të dyfishta
      </span>
    );
  if (points === 0)
    return (
      <span className={cn("inline-flex rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-muted ring-1 ring-inset ring-white/10", className)}>
        Pa pikë
      </span>
    );
  return null;
}
