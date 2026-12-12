"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * The question timer: a ring that drains smoothly over the time limit, with
 * the seconds left in the middle. The drain is a CSS animation started at
 * the right point, so it stays smooth while the number ticks once a second.
 */
export function TimerRing({
  limit,
  elapsedMs,
  remaining,
  size = 80,
  stroke = 7,
  className,
}: {
  limit: number;
  elapsedMs: number;
  remaining: number;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  // Fixed at mount: changing the delay later would restart the animation.
  const [delay] = useState(() => -Math.max(0, elapsedMs));
  const urgent = remaining <= 5;
  const r = (size - stroke) / 2;

  return (
    <div
      className={cn(
        "motion-transition relative flex shrink-0 items-center justify-center rounded-full font-display font-bold tabular-nums shadow-[0_6px_0_0_rgb(0_0_0/0.3)] transition-colors duration-500",
        urgent ? "animate-soft-pulse bg-[#ff6145] text-white" : "bg-white text-ink",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * (remaining >= 100 ? 0.3 : 0.42) }}
      role="timer"
      aria-label={`${remaining} sekonda të mbetura`}
    >
      <svg className="absolute inset-0 -rotate-90" width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={urgent ? "stroke-white/25" : "stroke-ink/10"} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          className={cn("timer-ring-drain", urgent ? "stroke-white" : "stroke-indigo-600")}
          style={{ animationDuration: `${limit}s`, animationDelay: `${delay}ms` }}
        />
      </svg>
      <span className="relative">{remaining}</span>
    </div>
  );
}
