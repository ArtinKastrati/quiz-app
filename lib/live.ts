"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/client";

export type LiveStatus = "lobby" | "question" | "reveal" | "finished";

export interface LiveQuestion {
  text: string;
  type: "multiple_choice" | "true_false";
  options: string[];
  correct?: string;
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
}

export interface LivePlayer {
  id: string;
  nickname: string;
  score: number;
  streak: number;
  joined_at: string;
}

export interface LiveAnswer {
  player_id: string;
  option_index: number;
  is_correct: boolean;
  points: number;
}

/** Result of the player_state() database function. */
export interface PlayerState {
  game_id: string;
  quiz_title: string;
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
  question?: { text: string; type: LiveQuestion["type"]; options: string[] };
  my_answer?: { option_index: number; is_correct: boolean | null; points: number | null } | null;
  correct_index?: number | null;
  leaderboard?: { nickname: string; score: number; rank: number }[];
}

export interface PlayerCredentials {
  player_id: string;
  token: string;
  nickname: string;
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

/** Tile colours for answer options A–F. */
export const OPTION_STYLES = [
  "bg-indigo-600 hover:bg-indigo-500",
  "bg-emerald-600 hover:bg-emerald-500",
  "bg-amber-500 hover:bg-amber-400",
  "bg-rose-600 hover:bg-rose-500",
  "bg-sky-600 hover:bg-sky-500",
  "bg-violet-600 hover:bg-violet-500",
];
export const LETTERS = "ABCDEF";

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
    channelRef.current?.send({ type: "broadcast", event: "sync", payload: {} }).catch(() => {});
  };
}

/** Seconds left on the current question, using a server clock offset. */
export function useCountdown(startedAt: string | null, timeLimit: number, active: boolean, clockOffsetMs: number) {
  // null until mounted, so server and client render the same first frame.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, startedAt]);

  if (!startedAt || now === null) return timeLimit;
  const elapsed = now + clockOffsetMs - new Date(startedAt).getTime();
  return Math.min(timeLimit, Math.max(0, Math.ceil(timeLimit - elapsed / 1000)));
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
