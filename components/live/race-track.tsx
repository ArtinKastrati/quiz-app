"use client";

import { useEffect, useState } from "react";
import type { AvatarBadge } from "@/lib/awards";
import { cn } from "@/lib/cn";
import { PlayerAvatar } from "./avatar";
import { CountUp } from "./count-up";
import { useWinter } from "@/components/festive/use-festive";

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
  const winter = useWinter();
  const tall = runners.length <= 5;
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGo(true), 450);
    return () => window.clearTimeout(t);
  }, []);
  const at = (score: number) => Math.min(1, Math.max(0, score / Math.max(1, finishScore)));

  return (
    <div className="w-full max-w-5xl">
      <ol className="relative space-y-1.5 rounded-3xl bg-ink/30 p-3 ring-1 ring-inset ring-white/10">
        {/* Finish line */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-3 right-[6.5rem] top-3 w-3 rounded-sm opacity-80"
          style={{ background: "repeating-conic-gradient(#fff 0 25%, #1d1135 0 50%) 0 0 / 12px 12px" }}
        />
        <span aria-hidden className={cn("absolute right-[5.6rem] text-3xl", winter ? "-top-9 right-[5.3rem] text-4xl" : "-top-7")}>
          {winter ? "🎄" : "🏁"}
        </span>
        {runners.map((r, i) => {
          const from = at(r.before);
          const to = at(r.score);
          return (
            <li key={r.id} className="flex animate-enter items-center gap-3" style={{ animationDelay: `${100 + i * 90}ms` }}>
              <span className="w-6 text-center font-display text-lg font-bold text-white/50">{i + 1}</span>
              <div
                className={cn(
                  "relative flex-1 rounded-2xl border-b-4",
                  winter ? "border-white/70 bg-sky-200/[0.13]" : cn("border-dashed border-white/10", i % 2 ? "bg-white/[0.03]" : "bg-white/[0.07]"),
                )}
                // Lanes share the height the screen has left, so "next" never falls off it.
                style={{ height: `clamp(2.5rem, calc((100vh - 25.5rem) / ${runners.length} - 0.4rem), 5.5rem)` }}
              >
                {/* Trail left behind this question */}
                <div
                  aria-hidden
                  className="motion-transition absolute bottom-2 h-1.5 rounded-full bg-lime-300/60 transition-all duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ left: `${from * 100}%`, width: go ? `${(to - from) * 100}%` : 0 }}
                />
                <div
                  className={cn("motion-transition absolute top-1/2 flex items-center gap-3 transition-[left,transform] duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]", winter ? "px-5" : "px-1")}
                  // left and translate move together, so the runner stays inside its lane at both ends
                  style={{ left: `${(go ? to : from) * 100}%`, transform: `translate(-${(go ? to : from) * 100}%, -50%)`, transitionDelay: `${i * 90}ms` }}
                >
                  <span className="relative">
                    {winter && <Sled small={!tall} />}
                    <PlayerAvatar avatar={r.avatar} nickname={r.nickname} badges={r.badges} size={tall ? "lg" : "sm"} badgeDelayMs={1700 + i * 90} mood={r.gained > 0 ? "happy" : "idle"} />
                  </span>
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

/** In winter every runner rides a sled. */
function Sled({ small }: { small: boolean }) {
  return (
    <svg viewBox="0 0 90 26" className={cn("absolute left-1/2 z-10 -translate-x-1/2", small ? "-bottom-1.5 w-[60px]" : "-bottom-2.5 w-[92px]")} aria-hidden>
      <path d="M8 5h62q5 0 7 4" stroke="#c9752f" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M22 8v11M54 8v11" stroke="#8a4b1a" strokeWidth="4" />
      <path d="M6 21h66q14 0 13-15" stroke="#e3263a" strokeWidth="4.500" strokeLinecap="round" fill="none" />
    </svg>
  );
}
