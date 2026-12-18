"use client";

import { useEffect, useState } from "react";
import type { AvatarBadge } from "@/lib/awards";
import { cn } from "@/lib/cn";
import { PlayerAvatar } from "./avatar";
import { CountUp } from "./count-up";

export interface RaceRunner {
  id: string;
  nickname: string;
  avatar?: string | null;
  score: number;
  /** Score before this question, where the runner starts. */
  before: number;
  /** Points just earned. */
  gained: number;
  badges: AvatarBadge[];
}

/**
 * The scoreboard as a race: every player runs in a lane towards the finish
 * flag, which stands for the best score the whole quiz allows. Runners start
 * where they were before this question and dash forward to their new score.
 */
export function RaceTrack({ runners, finishScore, more }: { runners: RaceRunner[]; finishScore: number; more: number }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGo(true), 450);
    return () => window.clearTimeout(t);
  }, []);
  const at = (score: number) => Math.min(1, Math.max(0, score / Math.max(1, finishScore)));

  return (
    <div className="w-full max-w-5xl">
      <ol className="relative space-y-2 rounded-3xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/10">
        {/* Finish line */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-3 right-[6.5rem] top-3 w-3 rounded-sm opacity-80"
          style={{ background: "repeating-conic-gradient(#fff 0 25%, #1d1135 0 50%) 0 0 / 12px 12px" }}
        />
        <span aria-hidden className="absolute -top-7 right-[5.6rem] text-3xl">
          🏁
        </span>
        {runners.map((r, i) => {
          const from = at(r.before);
          const to = at(r.score);
          return (
            <li key={r.id} className="flex animate-enter items-center gap-3" style={{ animationDelay: `${100 + i * 90}ms` }}>
              <span className="w-6 text-center font-display text-lg font-bold text-white/50">{i + 1}</span>
              <div
                className={cn(
                  "relative h-16 flex-1 rounded-2xl border-b-4 border-dashed border-white/10",
                  i % 2 ? "bg-white/[0.03]" : "bg-white/[0.07]",
                )}
              >
                {/* Trail left behind this question */}
                <div
                  aria-hidden
                  className="motion-transition absolute bottom-2 h-1.5 rounded-full bg-lime-300/60 transition-all duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ left: `${from * 100}%`, width: go ? `${(to - from) * 100}%` : 0 }}
                />
                <div
                  className="motion-transition absolute top-1/2 flex items-center gap-2 px-1 transition-[left,transform] duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  // left and translate move together, so the runner stays inside its lane at both ends
                  style={{ left: `${(go ? to : from) * 100}%`, transform: `translate(-${(go ? to : from) * 100}%, -50%)`, transitionDelay: `${i * 90}ms` }}
                >
                  <PlayerAvatar avatar={r.avatar} nickname={r.nickname} badges={r.badges} size="md" badgeDelayMs={1700 + i * 90} />
                  <span className="max-w-40 truncate rounded-lg bg-black/30 px-2 py-0.5 font-display text-base font-semibold text-white">
                    {r.nickname}
                    {r.gained > 0 && (
                      <span className="ml-1.5 animate-fade-in text-lime-300" style={{ animationDelay: `${600 + i * 90}ms` }}>
                        +{r.gained}
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <span className="w-20 text-right font-display text-xl font-bold tabular-nums text-white">
                <CountUp from={r.before} to={r.score} delay={500 + i * 90} />
              </span>
            </li>
          );
        })}
      </ol>
      {more > 0 && <p className="mt-2 text-center text-sm font-semibold text-white/60">+ {more} të tjerë në garë</p>}
    </div>
  );
}
