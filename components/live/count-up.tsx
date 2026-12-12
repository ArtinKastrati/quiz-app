"use client";

import { useEffect, useRef, useState } from "react";

/** A number that counts smoothly from `from` to `to` (scores on the scoreboard). */
export function CountUp({ from, to, duration = 1200, delay = 0 }: { from: number; to: number; duration?: number; delay?: number }) {
  const [value, setValue] = useState(from);
  const frame = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === to) {
      setValue(to);
      return;
    }
    setValue(from);
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4); // ease-out
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    const timer = window.setTimeout(() => {
      frame.current = requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame.current);
    };
  }, [from, to, duration, delay]);

  return <>{value}</>;
}
