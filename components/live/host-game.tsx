"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  Crown,
  Eye,
  Flame,
  LayoutDashboard,
  Lock,
  LockOpen,
  Maximize,
  Minimize,
  Play,
  RotateCcw,
  Shuffle,
  Square,
  Timer,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { JoinQrCode } from "./join-qr-code";
import { SoundToggle } from "./sound-toggle";
import { useFullscreen } from "./use-fullscreen";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import {
  HOST_GAME_COLUMNS,
  LETTERS,
  OPTION_STYLES,
  measureClockOffset,
  questionLimit,
  useLiveSync,
  useQuestionClock,
  type HostGame as HostGameRow,
  type LiveAnswer,
  type LivePlayer,
} from "@/lib/live";
import { setSoundEnabled, soundEnabled, sounds, startMusic, stopMusic } from "@/lib/sound";
import { createClient } from "@/lib/supabase/client";

const TIME_LIMITS = [5, 10, 20, 30, 45, 60, 90, 120];
const PLAYER_COLUMNS = "id, nickname, score, streak, joined_at, current_index, finished_at";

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

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const [g, p] = await Promise.all([
      supabase.from("live_games").select(HOST_GAME_COLUMNS).eq("id", initialGame.id).maybeSingle(),
      supabase
        .from("live_players")
        .select(PLAYER_COLUMNS)
        .eq("game_id", initialGame.id)
        .order("score", { ascending: false })
        .order("joined_at", { ascending: true }),
    ]);
    if (!g.data) return;
    const nextGame = g.data as HostGameRow;
    const a = await supabase
      .from("live_answers")
      .select("player_id, option_index, is_correct, points")
      .eq("game_id", initialGame.id)
      .eq("question_index", nextGame.current_index);
    // Update everything in one go so the screen never mixes old and new data.
    setGame(nextGame);
    if (a.data) setAnswerSet({ index: nextGame.current_index, list: a.data as LiveAnswer[] });
    if (p.data) setPlayers(p.data as LivePlayer[]);
  }, [initialGame.id]);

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
  const question = game.current_index >= 0 ? game.questions[game.current_index] : null;
  const limit = question ? questionLimit(game, game.current_index) : game.time_limit;
  const { remaining, leadIn, ready } = useQuestionClock(game.question_started_at, limit, game.status === "question", clockOffset);
  const answers = answerSet.index === game.current_index ? answerSet.list : [];
  const answersLoaded = answerSet.index === game.current_index;
  const everyoneAnswered = answersLoaded && players.length > 0 && answers.length >= players.length;
  const showScoreboard = game.status === "reveal" && scoreboardFor === game.current_index;
  const isLast = game.current_index + 1 >= total;

  // Reveal automatically when time is up or every player has answered.
  useEffect(() => {
    if (game.status !== "question" || !ready || leadIn > 0) return;
    if ((remaining <= 0 || everyoneAnswered) && revealedFor.current !== game.current_index) {
      revealedFor.current = game.current_index;
      run("host_reveal", { p_game_id: game.id, p_index: game.current_index });
    }
  }, [game.status, game.current_index, game.id, remaining, leadIn, ready, everyoneAnswered, run]);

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
    const start = () => startMusic();
    start();
    window.addEventListener("pointerdown", start, { once: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      stopMusic();
    };
  }, [game.status]);

  const answering = game.status === "question" && ready && leadIn === 0;
  useEffect(() => {
    if (game.status === "question" && leadIn > 0) sounds.tick();
  }, [game.status, leadIn]);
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
    if (game.status !== "finished") return;
    setPodiumStep(0);
    const timers = [1, 2, 3].map((step) =>
      window.setTimeout(() => {
        setPodiumStep(step);
        if (step === 3) sounds.fanfare();
      }, step * 1100),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [game.status]);

  const counts = useMemo(() => {
    const c = new Array(question?.options.length ?? 0).fill(0) as number[];
    answers.forEach((a) => {
      if (a.option_index < c.length) c[a.option_index] += 1;
    });
    return c;
  }, [answers, question]);
  const maxCount = Math.max(1, ...counts);

  const correctIndex = question ? question.options.indexOf(question.correct ?? "") : -1;
  const joinUrl = origin ? `${origin.replace(/^https?:\/\//, "")}/join` : "/join";

  const start = useCallback(() => run("host_next", { p_game_id: game.id, p_from_index: -1 }), [run, game.id]);
  const next = useCallback(() => {
    setScoreboardFor(null);
    run("host_next", { p_game_id: game.id, p_from_index: game.current_index });
  }, [run, game.id, game.current_index]);
  const reveal = useCallback(
    () => run("host_reveal", { p_game_id: game.id, p_index: game.current_index }),
    [run, game.id, game.current_index],
  );

  // The main button for the current screen (also on Space / Enter / →).
  const primary = useMemo(() => {
    if (game.status === "lobby") return players.length > 0 ? start : null;
    if (game.status === "question") return leadIn > 0 ? null : reveal;
    if (game.status === "reveal") {
      if (isLast || showScoreboard) return next;
      return () => setScoreboardFor(game.current_index);
    }
    return null;
  }, [game.status, game.current_index, players.length, leadIn, isLast, showScoreboard, start, reveal, next]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(el.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === " " || e.key === "Enter" || e.key === "ArrowRight") && primary && !busy) {
        e.preventDefault();
        primary();
      } else if (e.key === "m" || e.key === "M") {
        setSoundEnabled(!soundEnabled());
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [primary, busy]);

  async function hostAgain() {
    if (!game.quiz_id) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("host_create_game", { p_quiz_id: game.quiz_id, p_time_limit: game.time_limit });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    router.push(`/live/host/${data as string}`);
  }

  const setOption = (args: Record<string, unknown>) => run("host_set_options", { p_game_id: game.id, ...args });
  const toggleClass = (on: boolean) =>
    cn(
      "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors",
      on ? "border-indigo-400/50 bg-indigo-500/20 text-white" : "border-white/10 bg-white/[0.06] text-muted hover:text-white",
    );

  return (
    <Stage>
      <header className="flex h-16 items-center justify-between gap-4 border-b border-white/[0.06] px-4 sm:px-8">
        <Brand />
        <p className="hidden min-w-0 truncate text-sm font-medium text-muted md:block">{game.quiz_title}</p>
        <div className="flex items-center gap-1.5 sm:gap-2">
          {game.status !== "finished" && (
            <span className="mr-1 hidden rounded-md bg-white/[0.06] px-2 py-1 font-mono text-sm font-semibold tracking-widest text-white ring-1 ring-inset ring-white/10 sm:inline">
              {game.code}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-sm font-medium text-fg ring-1 ring-inset ring-white/10">
            <Users className="h-4 w-4 text-muted" aria-hidden /> {players.length}
          </span>
          {game.status !== "finished" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOption({ p_locked: !game.locked })}
              disabled={busy}
              title={game.locked ? "Unlock: let new players join" : "Lock: stop new players joining"}
              aria-pressed={game.locked}
            >
              {game.locked ? <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden /> : <LockOpen className="h-3.5 w-3.5" aria-hidden />}
              <span className="hidden lg:inline">{game.locked ? "Locked" : "Lock"}</span>
            </Button>
          )}
          <SoundToggle />
          {fullscreen.supported && (
            <Button
              variant="ghost"
              size="sm"
              onClick={fullscreen.toggle}
              title={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
            >
              {fullscreen.active ? <Minimize className="h-3.5 w-3.5" aria-hidden /> : <Maximize className="h-3.5 w-3.5" aria-hidden />}
              <span className="hidden lg:inline">{fullscreen.active ? "Exit full screen" : "Full screen"}</span>
            </Button>
          )}
          {game.status !== "finished" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (window.confirm("End this game for everyone?")) run("host_end_game", { p_game_id: game.id });
              }}
              disabled={busy}
            >
              <Square className="h-3.5 w-3.5" aria-hidden /> <span className="hidden sm:inline">End game</span>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 lg:py-10">
        {error && (
          <Alert tone="error" className="mb-4">
            {error}
          </Alert>
        )}

        {/* ---------------- Lobby ---------------- */}
        {game.status === "lobby" && (
          <div className="flex flex-1 flex-col items-center">
            <div className="w-full max-w-4xl rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-center shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-10">
              <div className="flex flex-col items-center gap-8 md:flex-row md:justify-center md:gap-12">
                <div>
                  <p className="text-[15px] text-muted">
                    Go to <span className="rounded-md bg-white/[0.08] px-2 py-1 font-semibold text-fg ring-1 ring-inset ring-white/10">{joinUrl}</span>
                  </p>
                  <p className="mt-8 text-xs font-semibold uppercase tracking-[0.25em] text-muted">Game code</p>
                  <p className="mt-2 text-7xl font-bold tracking-[0.15em] tabular-nums text-white sm:text-8xl">{game.code}</p>
                  {game.locked && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-sm font-medium text-amber-300 ring-1 ring-inset ring-amber-500/30">
                      <Lock className="h-3.5 w-3.5" aria-hidden /> Locked: nobody new can join
                    </p>
                  )}
                </div>
                {origin && (
                  <div className="flex flex-col items-center gap-2">
                    <JoinQrCode url={`${origin}/join?code=${game.code}`} />
                    <p className="text-xs text-muted">or scan to join</p>
                  </div>
                )}
              </div>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.08] pt-8">
                <label className="inline-flex items-center gap-2 text-sm text-muted">
                  <Timer className="h-4 w-4" aria-hidden /> Default time
                  <select
                    value={game.time_limit}
                    onChange={(e) => setOption({ p_time_limit: Number(e.target.value) })}
                    disabled={busy}
                    className="h-10 rounded-lg border border-white/10 bg-white/[0.06] px-2 text-fg"
                    title="Used by questions that don't have their own time limit"
                  >
                    {[...new Set([...TIME_LIMITS, game.time_limit])].sort((x, y) => x - y).map((t) => (
                      <option key={t} value={t}>
                        {t} seconds
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className={toggleClass(game.shuffle_questions)}
                  aria-pressed={game.shuffle_questions}
                  disabled={busy}
                  onClick={() => setOption({ p_shuffle_questions: !game.shuffle_questions })}
                >
                  <Shuffle className="h-4 w-4" aria-hidden /> Shuffle questions
                </button>
                <button
                  type="button"
                  className={toggleClass(game.shuffle_answers)}
                  aria-pressed={game.shuffle_answers}
                  disabled={busy}
                  onClick={() => setOption({ p_shuffle_answers: !game.shuffle_answers })}
                >
                  <Shuffle className="h-4 w-4" aria-hidden /> Shuffle answers
                </button>
              </div>
              <div className="mt-6 flex justify-center">
                <Button size="lg" onClick={start} loading={busy} disabled={players.length === 0}>
                  {!busy && <Play className="h-4 w-4" aria-hidden />} Start game
                </Button>
              </div>
              {players.length === 0 && (
                <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-400" />
                  </span>
                  Waiting for players to join…
                </p>
              )}
            </div>

            <div className="mt-10 w-full max-w-3xl">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-muted">
                <Users className="h-4 w-4 text-muted" aria-hidden /> {players.length} {players.length === 1 ? "player" : "players"}
              </h2>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <span
                    key={p.id}
                    className="group inline-flex animate-[pop_0.35s_ease-out] items-center gap-1 rounded-full bg-white/[0.07] py-1.5 pl-4 pr-1.5 text-[15px] font-medium text-white ring-1 ring-inset ring-white/10"
                  >
                    {p.nickname}
                    <button
                      type="button"
                      onClick={() => run("host_kick_player", { p_player_id: p.id })}
                      className="rounded-full p-1 text-muted opacity-60 transition group-hover:opacity-100 hover:bg-red-500/15 hover:text-red-300"
                      aria-label={`Remove ${p.nickname}`}
                      title="Remove player"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- Get ready (lead-in) ---------------- */}
        {game.status === "question" && question && (!ready || leadIn > 0) && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-muted">
              Question {game.current_index + 1} of {total}
            </p>
            <PointsBadge points={question.points} className="mt-3" />
            <h1 className="mt-6 max-w-4xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">{question.text}</h1>
            <div
              key={leadIn}
              className="mt-10 flex h-24 w-24 animate-[pop_0.35s_ease-out] items-center justify-center rounded-full bg-indigo-600 text-5xl font-bold tabular-nums text-white shadow-2xl shadow-indigo-950/60"
            >
              {ready ? leadIn : ""}
            </div>
          </div>
        )}

        {/* ---------------- Question / reveal ---------------- */}
        {((game.status === "question" && ready && leadIn === 0) || (game.status === "reveal" && !showScoreboard)) && question && (
          <div className="flex flex-1 flex-col">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <p className="font-medium text-muted">
                  Question {game.current_index + 1} of {total}
                </p>
                <PointsBadge points={question.points} />
              </div>
              {game.status === "question" ? (
                <div
                  className={cn(
                    "flex h-16 w-16 items-center justify-center rounded-full border-4 bg-white/[0.04] font-bold tabular-nums",
                    remaining >= 100 ? "text-lg" : "text-2xl",
                    remaining <= 5 ? "border-red-500 text-red-400" : "border-indigo-500 text-white",
                  )}
                  aria-label={`${remaining} seconds left`}
                >
                  {remaining}
                </div>
              ) : (
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-medium text-emerald-300 ring-1 ring-inset ring-emerald-500/30">
                  Answer revealed
                </span>
              )}
            </div>

            <h1 className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-8 text-center text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
              {question.text}
            </h1>

            <div className="mt-5 flex min-h-0 flex-1 items-stretch gap-5">
              {question.image_url && (
                <div className="hidden flex-1 items-center justify-center md:flex">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={question.image_url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="max-h-80 w-full rounded-2xl border border-white/10 bg-black/20 object-contain"
                  />
                </div>
              )}
              {game.status === "reveal" ? (
                <div className="flex flex-1 items-end justify-center gap-3 sm:gap-5" aria-label="Answer counts">
                  {question.options.map((option, i) => (
                    <div key={i} className={cn("flex w-20 flex-col items-center sm:w-24", i !== correctIndex && "opacity-45")}>
                      <span className="mb-1.5 flex items-center gap-1 text-xl font-bold tabular-nums text-white">
                        {i === correctIndex && <Check className="h-5 w-5 text-emerald-400" aria-label="Correct answer" />}
                        {counts[i]}
                      </span>
                      <div
                        className={cn("w-full rounded-t-lg transition-all duration-700", OPTION_STYLES[i].split(" ")[0])}
                        style={{ height: `${Math.max(8, (counts[i] / maxCount) * 160)}px` }}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center">
                  <p className="text-6xl font-bold tabular-nums text-white">{answers.length}</p>
                  <p className="text-muted">
                    of {players.length} answered
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {question.options.map((option, i) => {
                const isCorrect = i === correctIndex;
                const revealed = game.status === "reveal";
                return (
                  <div
                    key={i}
                    className={cn(
                      "relative flex min-h-20 items-center gap-4 overflow-hidden rounded-2xl px-5 py-4 text-lg font-semibold text-white shadow-lg shadow-black/20 transition-opacity sm:text-xl",
                      OPTION_STYLES[i].split(" ")[0],
                      revealed && !isCorrect && "opacity-35",
                    )}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/15 text-base ring-1 ring-inset ring-white/20">{LETTERS[i]}</span>
                    <span className="min-w-0 flex-1 break-words">{option}</span>
                    {revealed && isCorrect && <Check className="h-7 w-7 shrink-0" aria-label="Correct answer" />}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              {game.status === "question" ? (
                <Button variant="secondary" onClick={reveal} disabled={busy}>
                  <Eye className="h-4 w-4" aria-hidden /> Show answer now
                </Button>
              ) : isLast ? (
                <Button size="lg" onClick={next} loading={busy}>
                  {!busy && <Trophy className="h-4 w-4" aria-hidden />} Show podium
                </Button>
              ) : (
                <Button size="lg" onClick={() => setScoreboardFor(game.current_index)}>
                  Scoreboard <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* ---------------- Scoreboard ---------------- */}
        {showScoreboard && (
          <div className="flex flex-1 flex-col items-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">
              After question {game.current_index + 1} of {total}
            </p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white">Scoreboard</h1>
            <ol className="mt-8 w-full max-w-3xl space-y-2.5">
              {players.slice(0, 5).map((p, i) => {
                const a = answers.find((x) => x.player_id === p.id);
                return (
                  <li
                    key={p.id}
                    className="flex animate-[rise_0.4s_ease-out_both] items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.05] px-5 py-4 text-lg"
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    <span className="w-7 text-center font-semibold text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold text-white">{p.nickname}</span>
                    {p.streak >= 2 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-sm font-medium text-amber-300 ring-1 ring-inset ring-amber-500/30">
                        <Flame className="h-3.5 w-3.5" aria-hidden /> {p.streak}
                      </span>
                    )}
                    {a && a.points > 0 && <span className="text-base font-medium text-emerald-400">+{a.points}</span>}
                    <span className="w-24 text-right font-bold tabular-nums text-white">{p.score}</span>
                  </li>
                );
              })}
            </ol>
            {players.length === 0 && <p className="mt-8 text-muted">No players left in this game.</p>}
            <div className="mt-8">
              <Button size="lg" onClick={next} loading={busy}>
                Next question {!busy && <ArrowRight className="h-4 w-4" aria-hidden />}
              </Button>
            </div>
          </div>
        )}

        {/* ---------------- Finished ---------------- */}
        {game.status === "finished" && (
          <div className="flex flex-1 flex-col items-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">Game over</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white">Podium</h1>
            <p className="mt-1 text-muted">{game.quiz_title}</p>

            {players.length === 0 ? (
              <p className="mt-10 text-muted">Nobody played this game.</p>
            ) : (
              <>
                <div className="mt-10 flex w-full max-w-2xl items-end justify-center gap-3 sm:gap-5">
                  {[1, 0, 2].map((place) => {
                    const p = players[place];
                    if (!p) return <div key={place} className="flex-1" />;
                    const shown = podiumStep >= 3 - place;
                    const heights = ["h-44", "h-32", "h-24"];
                    const colors = [
                      "bg-gradient-to-b from-amber-300 to-amber-500",
                      "bg-gradient-to-b from-slate-200 to-slate-400",
                      "bg-gradient-to-b from-orange-300 to-orange-500",
                    ];
                    return (
                      <div key={place} className="flex flex-1 flex-col items-center">
                        <div className={cn("flex w-full flex-col items-center transition-all duration-500", shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0")}>
                          {place === 0 && <Crown className="mb-1 h-8 w-8 text-amber-400" aria-hidden />}
                          <p className="w-full truncate text-center text-lg font-semibold text-white sm:text-xl">{p.nickname}</p>
                          <p className="text-sm tabular-nums text-muted">{p.score} pts</p>
                        </div>
                        <div
                          className={cn(
                            "mt-2 flex w-full items-start justify-center rounded-t-xl pt-3 text-3xl font-bold text-slate-900 transition-all duration-700",
                            shown ? heights[place] : "h-4",
                            colors[place],
                          )}
                        >
                          {shown ? place + 1 : ""}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {players.length > 3 && podiumStep >= 3 && (
                  <ol className="mt-8 w-full max-w-2xl space-y-2" start={4}>
                    {players.slice(3).map((p, i) => (
                      <li key={p.id} className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-2.5">
                        <span className="w-6 text-center font-semibold text-muted">{i + 4}</span>
                        <span className="min-w-0 flex-1 truncate">{p.nickname}</span>
                        <span className="font-semibold tabular-nums">{p.score}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}

            <div className="mt-10 flex flex-wrap justify-center gap-2">
              {game.quiz_id && (
                <Button onClick={hostAgain} loading={busy}>
                  {!busy && <RotateCcw className="h-4 w-4" aria-hidden />} Host again
                </Button>
              )}
              <Link href={`/reports/${game.id}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-4 text-sm font-medium text-white hover:bg-white/10">
                <BarChart3 className="h-4 w-4" aria-hidden /> View report
              </Link>
              <Link href="/dashboard" className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-4 text-sm font-medium text-white hover:bg-white/10">
                <LayoutDashboard className="h-4 w-4" aria-hidden /> Back to dashboard
              </Link>
            </div>
          </div>
        )}

        {game.status !== "finished" && game.status !== "lobby" && (
          <p className="mt-6 hidden text-center text-xs text-muted/70 lg:block">Space or → to continue · F full screen · M mute</p>
        )}
      </main>
    </Stage>
  );
}

function PointsBadge({ points, className }: { points?: number | null; className?: string }) {
  if (points === 2)
    return (
      <span className={cn("inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-inset ring-amber-500/30", className)}>
        Double points
      </span>
    );
  if (points === 0)
    return (
      <span className={cn("inline-flex rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-muted ring-1 ring-inset ring-white/10", className)}>
        No points
      </span>
    );
  return null;
}
