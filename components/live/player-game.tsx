"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Crown, Flame, Hourglass, Loader2, PartyPopper, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import {
  LETTERS,
  OPTION_STYLES,
  clearCredentials,
  loadCredentials,
  useCountdown,
  useLiveSync,
  type PlayerCredentials,
  type PlayerState,
} from "@/lib/live";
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
        {state && (
          <div className="flex items-center gap-3 text-sm">
            <span className="max-w-32 truncate font-medium">{state.nickname}</span>
            <span className="rounded-full bg-indigo-500/20 px-2.5 py-1 font-semibold tabular-nums text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
              {state.score}
            </span>
          </div>
        )}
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

  const remaining = useCountdown(state?.question_started_at ?? null, state?.time_limit ?? 20, state?.status === "question", offset);

  async function answer(optionIndex: number) {
    if (!creds || !state || submitting !== null || state.my_answer) return;
    setSubmitting(optionIndex);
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

  // ---------------- Lobby ----------------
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
          <h1 className="mt-3 text-2xl font-semibold">Game over!</h1>
          <p className="mt-2 text-lg">
            You finished <span className="font-semibold">{ordinal(state.rank)}</span> of {state.player_count} with{" "}
            <span className="font-semibold tabular-nums">{state.score}</span> points.
          </p>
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
      {state.status === "question" && (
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
            {correct && <p className="mt-1 text-xl font-semibold">+{mine?.points} points</p>}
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
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Waiting for the next question…
          </p>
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
