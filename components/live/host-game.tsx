"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BarChart3, Check, Crown, Eye, LayoutDashboard, Maximize, Minimize, Play, RotateCcw, Square, Timer, Users, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { JoinQrCode } from "./join-qr-code";
import { useFullscreen } from "./use-fullscreen";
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
  const fullscreen = useFullscreen();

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
    <Stage>
      <header className="flex h-16 items-center justify-between gap-4 border-b border-white/[0.06] px-4 sm:px-8">
        <Brand />
        <p className="hidden min-w-0 truncate text-sm font-medium text-muted sm:block">{game.quiz_title}</p>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-sm font-medium text-fg ring-1 ring-inset ring-white/10">
            <Users className="h-4 w-4 text-muted" aria-hidden /> {players.length}
          </span>
          {fullscreen.supported && (
            <Button
              variant="ghost"
              size="sm"
              onClick={fullscreen.toggle}
              title={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
            >
              {fullscreen.active ? <Minimize className="h-3.5 w-3.5" aria-hidden /> : <Maximize className="h-3.5 w-3.5" aria-hidden />}
              <span className="hidden sm:inline">{fullscreen.active ? "Exit full screen" : "Full screen"}</span>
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
            <div className="w-full max-w-4xl rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-center shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-10">
              <div className="flex flex-col items-center gap-8 md:flex-row md:justify-center md:gap-12">
                <div>
                  <p className="text-[15px] text-muted">
                    Go to <span className="rounded-md bg-white/[0.08] px-2 py-1 font-semibold text-fg ring-1 ring-inset ring-white/10">{joinUrl}</span>
                  </p>
                  <p className="mt-8 text-xs font-semibold uppercase tracking-[0.25em] text-muted">Game code</p>
                  <p className="mt-2 text-7xl font-bold tracking-[0.15em] tabular-nums text-white sm:text-8xl">{game.code}</p>
                </div>
                {origin && (
                  <div className="flex flex-col items-center gap-2">
                    <JoinQrCode url={`${origin}/join?code=${game.code}`} />
                    <p className="text-xs text-muted">or scan to join</p>
                  </div>
                )}
              </div>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3 border-t border-white/[0.08] pt-8">
                <label className="inline-flex items-center gap-2 text-sm text-muted">
                  <Timer className="h-4 w-4" aria-hidden /> Time per question
                  <select
                    value={game.time_limit}
                    onChange={(e) => run("host_set_time_limit", { p_game_id: game.id, p_time_limit: Number(e.target.value) })}
                    disabled={busy}
                    className="h-10 rounded-lg border border-white/10 bg-white/[0.06] px-2 text-fg"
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
                    className="group inline-flex items-center gap-1 rounded-full bg-white/[0.07] py-1.5 pl-4 pr-1.5 text-[15px] font-medium text-white ring-1 ring-inset ring-white/10"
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

            <h1 className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-10 text-center text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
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
                      "relative flex min-h-20 items-center gap-4 overflow-hidden rounded-2xl px-5 py-4 text-lg font-semibold text-white shadow-lg shadow-black/20 transition-opacity sm:text-xl",
                      OPTION_STYLES[i].split(" ")[0],
                      revealed && !isCorrect && "opacity-35",
                    )}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/15 text-base ring-1 ring-inset ring-white/20">{LETTERS[i]}</span>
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
                <span className="text-3xl font-semibold tabular-nums text-white">{answers.length}</span> / {players.length} answered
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
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Leaderboard</h2>
                <ol className="space-y-2">
                  {players.slice(0, 5).map((p, i) => {
                    const a = answers.find((x) => x.player_id === p.id);
                    return (
                      <li key={p.id} className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.04] px-5 py-3.5 text-[15px]">
                        <span className="w-6 text-center font-semibold text-muted">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-medium">{p.nickname}</span>
                        {p.streak >= 2 && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-inset ring-amber-500/30">
                            {p.streak} in a row
                          </span>
                        )}
                        {a && a.points > 0 && <span className="text-sm font-medium text-emerald-400">+{a.points}</span>}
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
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">Game over</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white">Final results</h1>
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
                    const colors = [
                      "bg-gradient-to-b from-amber-300 to-amber-500",
                      "bg-gradient-to-b from-slate-200 to-slate-400",
                      "bg-gradient-to-b from-orange-300 to-orange-500",
                    ];
                    return (
                      <div key={place} className="flex flex-1 flex-col items-center">
                        {place === 0 && <Crown className="mb-1 h-7 w-7 text-amber-500" aria-hidden />}
                        <p className="w-full truncate text-center font-semibold text-white sm:text-lg">{p.nickname}</p>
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
      </main>
    </Stage>
  );
}
