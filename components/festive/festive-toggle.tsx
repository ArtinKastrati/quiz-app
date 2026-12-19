"use client";

import { Snowflake } from "lucide-react";
import { cn } from "@/lib/cn";
import { setFestive, useFestive, useSeason } from "./use-festive";

/** Turns the holiday look on or off on this device. Only there in season. */
export function FestiveToggle({ className }: { className?: string }) {
  const season = useSeason();
  const on = useFestive();
  if (!season) return null;
  const label = on ? "Fike pamjen festive" : "Ndize pamjen festive";
  return (
    <button
      type="button"
      onClick={() => setFestive(!on)}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={cn("rounded-lg p-2 transition-colors hover:bg-surface-2", on ? "text-sky-500" : "text-muted hover:text-fg", className)}
    >
      <Snowflake className="h-[18px] w-[18px]" aria-hidden />
    </button>
  );
}
