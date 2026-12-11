"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Crown, Eye, LayoutDashboard, Play, RotateCcw, Square, Timer, Users, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import {
  LETTERS,
  OPTION_STYLES,
  measureClockOffset,
  useCountdown,
  useLiveSync,
  type HostGame as HostGameRow,
  type LiveAnswer,
  type LivePlayer,
} from "@/lib/live";
import { createClient } from "@/lib/supabase/client";

const TIME_LIMITS = [5, 10, 20, 30, 45, 60, 90, 120];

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
  const revealedFor = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const [g, p] = await Promise.all([
      supabase
        .from("live_games")
        .select("id, quiz_id, quiz_title, code, status, current_index, question_started_at, time_limit, questions")
        .eq("id", initialGame.id)
        .maybeSingle(),
      supabase
        .from("live_players")
        .select("id, nickname, score, streak, joined_at")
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
  const remaining = useCountdown(game.question_started_at, game.time_limit, game.status === "question", clockOffset);
  const answers = answerSet.index === game.current_index ? answerSet.list : [];
  const answersLoaded = answerSet.index === game.current_index;
  const everyoneAnswered = answersLoaded && players.length > 0 && answers.length >= players.length;

  // Reveal automatically when time is up or every player has answered.
  useEffect(() => {
    if (game.status !== "question") return;
    if ((remaining <= 0 || everyoneAnswered) && revealedFor.current !== game.current_index) {
      revealedFor.current = game.current_index;
      run("host_reveal", { p_game_id: game.id, p_index: game.current_index });
    }
  }, [game.status, game.current_index, game.id, remaining, everyoneAnswered, run]);

  const counts = useMemo(() => {
    const c = new Array(question?.options.length ?? 0).fill(0) as number[];
    answers.forEach((a) => {
      if (a.option_index < c.length) c[a.option_index] += 1;
    });
    return c;
  }, [answers, question]);

  const correctIndex = question ? question.options.indexOf(question.correct ?? "") : -1;
  const joinUrl = origin ? `${origin.replace(/^https?:\/\//, "")}/join` : "/join";

  async function hostAgain() {
    if (!game.quiz_id) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("host_create_game", { p_quiz_id: game.quiz_id, p_time_limit: game.time_limit });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    router.push(`/live/host/${data as string}`);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
        <Brand />
        <p className="hidden min-w-0 truncate text-sm font-medium text-muted sm:block">{game.quiz_title}</p>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm text-muted">
            <Users className="h-4 w-4" aria-hidden /> {players.length}
          </span>
          {game.status !== "finished" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (window.confirm("End this game for everyone?")) run("host_end_game", { p_game_id: game.id });
              }}
              disabled={busy}
            >
              <Square className="h-3.5 w-3.5" aria-hidden /> End game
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
            <div className="w-full max-w-3xl rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-10">
              <p className="text-muted">
                Go to <span className="font-semibold text-fg">{joinUrl}</span> and enter the game code
              </p>
              <p className="mt-3 font-mono text-6xl font-bold tracking-[0.2em] text-indigo-600 sm:text-8xl dark:text-indigo-400">
                {game.code}
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <label className="inline-flex items-center gap-2 text-sm text-muted">
                  <Timer className="h-4 w-4" aria-hidden /> Time per question
                  <select
                    value={game.time_limit}
                    onChange={(e) => run("host_set_time_limit", { p_game_id: game.id, p_time_limit: Number(e.target.value) })}
                    disabled={busy}
                    className="h-9 rounded-lg border border-border bg-surface px-2 text-fg"
                  >
                    {[...new Set([...TIME_LIMITS, game.time_limit])].sort((x, y) => x - y).map((t) => (
                      <option key={t} value={t}>
                        {t} seconds
                      </option>
                    ))}
                  </select>
                </label>
                <Button size="lg" onClick={() => run("host_next", { p_game_id: game.id, p_from_index: -1 })} loading={busy} disabled={players.length === 0}>
                  {!busy && <Play className="h-4 w-4" aria-hidden />} Start game
                </Button>
              </div>
              {players.length === 0 && <p className="mt-3 text-sm text-muted">Waiting for players to join…</p>}
            </div>

            <div className="mt-8 w-full max-w-3xl">
              <h2 className="mb-3 flex items-center gap-2 font-semibold">
                <Users className="h-4 w-4 text-muted" aria-hidden /> {players.length} {players.length === 1 ? "player" : "players"}
              </h2>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <span
                    key={p.id}
                    className="group inline-flex items-center gap-1 rounded-full border border-border bg-surface py-1.5 pl-4 pr-2 font-medium shadow-sm"
                  >
                    {p.nickname}
                    <button
                      type="button"
                      onClick={() => run("host_kick_player", { p_player_id: p.id })}
                      className="rounded-full p-1 text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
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

        {/* ---------------- Question / reveal ---------------- */}
        {(game.status === "question" || game.status === "reveal") && question && (
          <div className="flex flex-1 flex-col">
            <div className="flex items-center justify-between gap-4">
              <p className="font-medium text-muted">
                Question {game.current_index + 1} of {total}
              </p>
              {game.status === "question" ? (
                <div
                  className={cn(
                    "flex h-14 w-14 items-center justify-center rounded-full border-4 text-xl font-bold tabular-nums",
                    remaining <= 5 ? "border-red-500 text-red-600" : "border-indigo-500 text-fg",
                  )}
                  aria-label={`${remaining} seconds left`}
                >
                  {remaining}
                </div>
              ) : (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  Answer revealed
                </span>
              )}
            </div>

            <h1 className="mt-4 rounded-2xl border border-border bg-surface p-6 text-center text-2xl font-semibold shadow-sm sm:text-4xl">
              {question.text}
            </h1>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {question.options.map((option, i) => {
                const isCorrect = i === correctIndex;
                const revealed = game.status === "reveal";
                return (
                  <div
                    key={i}
                    className={cn(
                      "relative flex min-h-20 items-center gap-4 overflow-hidden rounded-xl px-5 py-4 text-lg font-semibold text-white sm:text-xl",
                      OPTION_STYLES[i].split(" ")[0],
                      revealed && !isCorrect && "opacity-35",
                    )}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/20 text-base">{LETTERS[i]}</span>
                    <span className="min-w-0 flex-1 break-words">{option}</span>
                    {revealed && (
                      <span className="flex shrink-0 items-center gap-2 text-base">
                        {counts[i]}
                        {isCorrect && <Check className="h-6 w-6" aria-label="Correct answer" />}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted">
                <span className="text-2xl font-semibold tabular-nums text-fg">{answers.length}</span> / {players.length} answered
              </p>
              {game.status === "question" ? (
                <Button variant="secondary" onClick={() => run("host_reveal", { p_game_id: game.id, p_index: game.current_index })} disabled={busy}>
                  <Eye className="h-4 w-4" aria-hidden /> Show answer now
                </Button>
              ) : (
                <Button size="lg" onClick={() => run("host_next", { p_game_id: game.id, p_from_index: game.current_index })} loading={busy}>
                  {game.current_index + 1 >= total ? "Show final results" : "Next question"}
                  {!busy && <ArrowRight className="h-4 w-4" aria-hidden />}
                </Button>
              )}
            </div>

            {game.status === "reveal" && players.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-lg font-semibold">Leaderboard</h2>
                <ol className="space-y-2">
                  {players.slice(0, 5).map((p, i) => {
                    const a = answers.find((x) => x.player_id === p.id);
                    return (
                      <li key={p.id} className="flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm">
                        <span className="w-6 text-center font-semibold text-muted">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-medium">{p.nickname}</span>
                        {a && a.points > 0 && <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">+{a.points}</span>}
                        {p.streak >= 2 && <span className="text-xs text-amber-600 dark:text-amber-400">{p.streak} in a row</span>}
                        <span className="w-20 text-right font-semibold tabular-nums">{p.score}</span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </div>
        )}

        {/* ---------------- Finished ---------------- */}
        {game.status === "finished" && (
          <div className="flex flex-1 flex-col items-center">
            <h1 className="text-3xl font-semibold tracking-tight">Final results</h1>
            <p className="mt-1 text-muted">{game.quiz_title}</p>

            {players.length === 0 ? (
              <p className="mt-10 text-muted">Nobody played this game.</p>
            ) : (
              <>
                <div className="mt-10 flex w-full max-w-2xl items-end justify-center gap-3 sm:gap-5">
                  {[1, 0, 2].map((place) => {
                    const p = players[place];
                    if (!p) return <div key={place} className="flex-1" />;
                    const heights = ["h-40", "h-28", "h-20"];
                    const colors = ["bg-amber-400", "bg-slate-300 dark:bg-slate-500", "bg-orange-300 dark:bg-orange-700"];
                    return (
                      <div key={place} className="flex flex-1 flex-col items-center">
                        {place === 0 && <Crown className="mb-1 h-7 w-7 text-amber-500" aria-hidden />}
                        <p className="w-full truncate text-center font-semibold sm:text-lg">{p.nickname}</p>
                        <p className="text-sm tabular-nums text-muted">{p.score} pts</p>
                        <div
                          className={cn(
                            "mt-2 flex w-full items-start justify-center rounded-t-xl pt-3 text-3xl font-bold text-slate-900",
                            heights[place],
                            colors[place],
                          )}
                        >
                          {place + 1}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {players.length > 3 && (
                  <ol className="mt-8 w-full max-w-2xl space-y-2" start={4}>
                    {players.slice(3).map((p, i) => (
                      <li key={p.id} className="flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-2.5">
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
              <Link href="/dashboard" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium shadow-sm hover:bg-surface-2">
                <LayoutDashboard className="h-4 w-4" aria-hidden /> Back to dashboard
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
