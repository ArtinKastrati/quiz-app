"use client";

import { useEffect, useRef, useState } from "react";
import type { LivePlayer } from "@/lib/live";
import { buzz } from "@/lib/sound";
import { CHEERS, sendSignal, useStageSignals } from "@/lib/stage-signals";
import { PlayerAvatar } from "./avatar";

const MAX_AT_ONCE = 16;

/** Reactions from the phones, floating up the big screen with their animal. */
export function CheerLayer({ gameId, players, enabled }: { gameId: string; players: LivePlayer[]; enabled: boolean }) {
  const [cheers, setCheers] = useState<{ n: number; cheer: number; player: LivePlayer; x: number; sway: number }[]>([]);
  const counter = useRef(0);
  useStageSignals(gameId, enabled, (signal) => {
    if (!("cheer" in signal)) return;
    const player = players.find((p) => p.id === signal.player);
    if (!player) return;
    const n = ++counter.current;
    setCheers((list) => [...list, { n, cheer: signal.cheer, player, x: 3 + Math.random() * 18 + (n % 2 ? 0 : 74), sway: (Math.random() - 0.5) * 90 }].slice(-MAX_AT_ONCE));
    window.setTimeout(() => setCheers((list) => list.filter((c) => c.n !== n)), 3200);
  });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {cheers.map((c) => (
        <div key={c.n} className="absolute bottom-16 flex animate-cheer flex-col items-center" style={{ left: `${c.x}%`, "--sway": `${c.sway}px` } as React.CSSProperties}>
          <span className="text-5xl drop-shadow-lg">{CHEERS[c.cheer]}</span>
          <span className="-mt-1 flex items-center gap-1 rounded-full bg-ink/80 py-0.5 pl-0.5 pr-2.5 font-display text-sm font-semibold text-white">
            <PlayerAvatar avatar={c.player.avatar} nickname={c.player.nickname} size="xs" />
            {c.player.nickname}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The phone's row of reactions between questions. */
export function CheerBar({ gameId, playerId }: { gameId: string; playerId: string }) {
  const [sent, setSent] = useState<{ cheer: number; n: number } | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <div className="mx-auto mt-6 flex w-fit items-center gap-1 rounded-full bg-white/10 p-1.5 ring-1 ring-inset ring-white/15" role="group" aria-label="Dërgo një reagim në ekranin e madh">
      {CHEERS.map((emoji, i) => (
        <button
          key={emoji}
          type="button"
          disabled={sent !== null}
          onClick={() => {
            sendSignal(gameId, { player: playerId, cheer: i });
            buzz(15);
            setSent((s) => ({ cheer: i, n: (s?.n ?? 0) + 1 }));
            timer.current = window.setTimeout(() => setSent(null), 1100);
          }}
          className="relative flex h-12 w-12 items-center justify-center rounded-full text-[26px] transition hover:bg-white/15 active:scale-90 disabled:opacity-60"
          aria-label={`Reagimi ${emoji}`}
        >
          {emoji}
          {sent?.cheer === i && (
            <span className="pointer-events-none absolute inset-0 flex animate-cheer items-center justify-center" aria-hidden>
              {emoji}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
