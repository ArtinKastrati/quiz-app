"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/client";

export type LiveStatus = "lobby" | "question" | "reveal" | "finished" | "open";
export type GameMode = "live" | "challenge";

export interface LiveQuestion {
  text: string;
  type: "multiple_choice" | "true_false" | "poll" | "short_answer" | "ordering";
  options: string[];
  correct?: string;
  /** Every correct option (snapshots from older games only have `correct`). */
  corrects?: string[] | null;
  /** Players must pick every correct option. */
  select_all?: boolean | null;
  time_limit?: number | null;
  points?: number | null;
  image_url?: string | null;
  /** Why the answer is right (migration 0011). */
  explanation?: string | null;
  /** How the class answered before talking it over and voting again (migration 0018). */
  first_votes?: FirstVotes | null;
}

export interface FirstVotes {
  answered: number;
  right: number;
  /** Votes per option. */
  counts: number[];
}

export { HOST_GAME_COLUMNS } from "./live-columns";

/** Seconds allowed for a question: its own limit, or the game default. */
export function questionLimit(game: { time_limit: number; questions: LiveQuestion[] }, index: number) {
  return game.questions[index]?.time_limit ?? game.time_limit;
}

/** Indexes of the correct options of a game question (of an ordering question: in the right order). */
export function correctIndexes(q: LiveQuestion | undefined | null): number[] {
  if (!q) return [];
  const answers = q.corrects?.length ? q.corrects : q.correct !== undefined ? [q.correct] : [];
  if (q.type === "ordering") return answers.map((a) => q.options.indexOf(a)).filter((i) => i >= 0);
  return q.options.map((o, i) => (answers.includes(o) ? i : -1)).filter((i) => i >= 0);
}

/** True when players must pick every correct option of a game question. */
export function isSelectAllQuestion(q: LiveQuestion | undefined | null) {
  return Boolean(q?.select_all) && correctIndexes(q).length > 1;
}

/** Row of public.live_games as the host reads it. */
export interface HostGame {
  id: string;
  quiz_id: string | null;
  quiz_title: string;
  code: string;
  status: LiveStatus;
  current_index: number;
  question_started_at: string | null;
  time_limit: number;
  questions: LiveQuestion[];
  mode: GameMode;
  ends_at: string | null;
  locked: boolean;
  shuffle_questions: boolean;
  shuffle_answers: boolean;
  /** Every question of the quiz when only some are played (migration 0010). */
  question_pool?: LiveQuestion[] | null;
  /** Players get random nicknames (migration 0010). */
  random_names?: boolean;
  /** Same points at any speed and no ranking (migration 0015). */
  test_mode?: boolean;
  /** The class that plays: students pick their name from its list (migration 0016). */
  class_id?: string | null;
  /** Look of the game; null follows the season (migration 0012). */
  theme?: "classic" | "winter" | null;
}

export interface LivePlayer {
  id: string;
  nickname: string;
  score: number;
  streak: number;
  joined_at: string;
  current_index: number;
  finished_at: string | null;
  /** Picked when joining (migration 0011). */
  avatar?: string | null;
}

export interface LiveAnswer {
  player_id: string;
  option_index: number;
  /** Every option picked (null for answers saved before this existed). */
  option_indexes?: number[] | null;
  is_correct: boolean | null;
  points: number;
  /** What the player typed (migration 0015). */
  answer_text?: string | null;
  /** The player's streak before this answer (migration 0018). */
  streak_before?: number | null;
}

/** Result of the player_state() database function. */
export interface PlayerState {
  game_id: string;
  mode: GameMode;
  ends_at: string | null;
  quiz_title: string;
  /** The host's theme; null follows the season (migration 0012). */
  theme?: "classic" | "winter" | null;
  status: LiveStatus;
  current_index: number;
  total_questions: number;
  time_limit: number;
  question_started_at: string | null;
  server_now: string;
  nickname: string;
  score: number;
  /** null while a question is open */
  streak: number | null;
  rank: number;
  player_count: number;
  question?: {
    text: string;
    type: LiveQuestion["type"];
    options: string[];
    points: number;
    image_url: string | null;
    /** Players pick every correct answer and then send. */
    select_all?: boolean;
  };
  /** The class talked it over and answers this question again (migration 0018). */
  revote?: boolean;
  /** After the reveal: why the answer is right (migration 0011). */
  explanation?: string | null;
  /** The animal the player picked (migration 0011). */
  avatar?: string | null;
  /** The player just ahead in the ranking and the points gap. */
  ahead?: { nickname: string; gap: number } | null;
  /** In a challenge: true once the whole challenge has closed. */
  game_over?: boolean;
  /** Same points at any speed and no ranking (migration 0015). */
  test_mode?: boolean;
  /** A test done at home that has not closed yet: nothing is right or wrong so far. */
  results_hidden?: boolean;
  /** When finished: right answers and scored questions. null while results are hidden. */
  correct_count?: number | null;
  scored_count?: number;
  my_answer?: { option_index: number; option_indexes?: number[]; text?: string | null; is_correct: boolean | null; points: number | null } | null;
  correct_index?: number | null;
  /** Every correct option, shown on reveal. */
  correct_indexes?: number[] | null;
  leaderboard?: { nickname: string; score: number; rank: number; avatar?: string | null }[];
}

export interface PlayerCredentials {
  player_id: string;
  token: string;
  nickname: string;
  avatar?: string | null;
}

const credKey = (gameId: string) => `live-player:${gameId}`;

export function saveCredentials(gameId: string, creds: PlayerCredentials) {
  try {
    localStorage.setItem(credKey(gameId), JSON.stringify(creds));
  } catch {}
}

export function loadCredentials(gameId: string): PlayerCredentials | null {
  try {
    const raw = localStorage.getItem(credKey(gameId));
    return raw ? (JSON.parse(raw) as PlayerCredentials) : null;
  } catch {
    return null;
  }
}

export function clearCredentials(gameId: string) {
  try {
    localStorage.removeItem(credKey(gameId));
  } catch {}
}

/**
 * Keeps a screen in sync with a live game. Realtime broadcast messages are
 * only a hint ("something changed, refetch"); the database is the source of
 * truth, and polling covers dropped connections.
 */
export function useLiveSync(gameId: string, refresh: () => void, pollMs: number) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const channelRef = useRef<ReturnType<SupabaseClient["channel"]> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`live:${gameId}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "sync" }, () => refreshRef.current())
      .subscribe();
    channelRef.current = channel;

    const interval = window.setInterval(() => refreshRef.current(), pollMs);
    const onVisible = () => document.visibilityState === "visible" && refreshRef.current();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [gameId, pollMs]);

  /** Tell the other screens in this game to refetch. */
  return function ping() {
    const channel = channelRef.current;
    if (!channel) return;
    // Over the open connection when there is one, otherwise over HTTP
    // (Supabase no longer falls back to HTTP on its own).
    const sent = channel.state === "joined" ? channel.send({ type: "broadcast", event: "sync", payload: {} }) : channel.httpSend("sync", {});
    sent.catch(() => {});
  };
}

/**
 * Clock for the current question, using a server clock offset.
 * `leadIn` counts down the "get ready" seconds before answers open;
 * `remaining` is the seconds left to answer.
 */
export function useQuestionClock(startedAt: string | null, timeLimit: number, active: boolean, clockOffsetMs: number) {
  // null until mounted, so server and client render the same first frame.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, startedAt]);

  if (!startedAt || now === null) return { remaining: timeLimit, leadIn: 0, ready: false, elapsedMs: 0 };
  const elapsed = now + clockOffsetMs - new Date(startedAt).getTime();
  return {
    remaining: Math.min(timeLimit, Math.max(0, Math.ceil(timeLimit - elapsed / 1000))),
    leadIn: elapsed < 0 ? Math.ceil(-elapsed / 1000) : 0,
    ready: true,
    /** Milliseconds since answering opened (negative during the lead-in). */
    elapsedMs: elapsed,
  };
}

const NICK_A = ["Shqiponja", "Ylli", "Rrufeja", "Ariu", "Delfini", "Raketa", "Luani", "Dhelpra", "Kometa", "Bufi", "Tigri", "Flutura"];
const NICK_B = ["Trim", "Shpejtë", "Zgjuar", "Gaz", "Fat", "Fortë", "Diell", "Hënë", "Shkëlqim", "Kampion", "Vrap", "Zjarr"];
/** A friendly random nickname such as "ShqiponjaTrim". */
export function randomNickname() {
  const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
  return `${pick(NICK_A)}${pick(NICK_B)}`;
}

/** Measures (server time − local time) once. */
export async function measureClockOffset(): Promise<number> {
  try {
    const before = Date.now();
    const { data, error } = await createClient().rpc("server_now");
    const after = Date.now();
    if (error || !data) return 0;
    return new Date(data as string).getTime() - (before + after) / 2;
  } catch {
    return 0;
  }
}
