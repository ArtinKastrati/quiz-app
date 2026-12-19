"use client";

import { useEffect, useRef } from "react";
import { createClient } from "./supabase/client";

/**
 * Phones as controllers for the big screen: jumps, dances, throws and
 * cheers. They go over their own Realtime channel that only the host
 * listens to, so thirty phones do not all receive each other's taps. Nothing
 * is stored and nothing depends on them: a lost signal is just a lost jump.
 */
export const MOVES = ["jump", "dance", "spin", "throw"] as const;
export type Move = (typeof MOVES)[number];
export const CHEERS = ["👏", "😂", "😮", "🔥", "❤️"] as const;

export type Signal = { player: string; move: Move } | { player: string; cheer: number };

const channelName = (gameId: string) => `stage:${gameId}`;
/** Fastest a single phone is listened to. */
const THROTTLE_MS = 400;

let sender: { name: string; channel: ReturnType<ReturnType<typeof createClient>["channel"]> } | null = null;

export function sendSignal(gameId: string, signal: Signal) {
  const name = channelName(gameId);
  // Never subscribed: each signal is one small HTTP request.
  if (sender?.name !== name) sender = { name, channel: createClient().channel(name) };
  sender.channel.httpSend("act", signal).catch(() => {});
}

/** Anyone could send anything here, so only accept what we know. */
function parse(payload: unknown): Signal | null {
  if (!payload || typeof payload !== "object") return null;
  const { player, move, cheer } = payload as Record<string, unknown>;
  if (typeof player !== "string") return null;
  if (typeof move === "string" && (MOVES as readonly string[]).includes(move)) return { player, move: move as Move };
  if (typeof cheer === "number" && Number.isInteger(cheer) && cheer >= 0 && cheer < CHEERS.length) return { player, cheer };
  return null;
}

/** Host side: calls `onSignal` for every accepted signal while `enabled`. */
export function useStageSignals(gameId: string, enabled: boolean, onSignal: (signal: Signal) => void) {
  const handler = useRef(onSignal);
  handler.current = onSignal;
  useEffect(() => {
    if (!enabled) return;
    const supabase = createClient();
    const last = new Map<string, number>();
    const channel = supabase
      .channel(channelName(gameId))
      .on("broadcast", { event: "act" }, ({ payload }) => {
        const signal = parse(payload);
        if (!signal) return;
        const now = Date.now();
        if (now - (last.get(signal.player) ?? 0) < THROTTLE_MS) return;
        last.set(signal.player, now);
        handler.current(signal);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId, enabled]);
}
