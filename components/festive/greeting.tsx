"use client";

import { festiveGreeting } from "@/lib/season";
import { cn } from "@/lib/cn";
import { useContext } from "react";
import { WinterContext, useFestive } from "./use-festive";

/** "Gëzuar Festat!" (or the new year from 26 December) while the look is festive. */
export function FestiveGreeting({ className, fallback = null }: { className?: string; fallback?: React.ReactNode }) {
  const season = useFestive();
  // Inside a live game its theme decides.
  const festive = useContext(WinterContext) ?? season;
  return festive ? <span className={cn("inline-flex items-center gap-2", className)}>🎄 {festiveGreeting()}</span> : fallback;
}
