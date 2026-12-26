"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WrittenGroup } from "@/lib/written";

/**
 * What the class wrote, grouped. The teacher can accept an answer as right or
 * take that back. On the big screen the wrong ones stay covered until the
 * teacher asks for them, since the whole class can read them.
 */
export function WrittenAnswers({
  groups,
  onMark,
  busy,
  stage = false,
}: {
  groups: WrittenGroup[];
  onMark?: (text: string, right: boolean) => void;
  busy?: boolean;
  /** On the big screen: larger, and wrong answers start hidden. */
  stage?: boolean;
}) {
  const [showWrong, setShowWrong] = useState(!stage);
  const wrong = groups.filter((g) => !g.right);
  const shown = showWrong ? groups : groups.filter((g) => g.right);
  return (
    <div className={cn(stage && "flex w-full flex-col items-center")}>
      <ul className={cn("flex flex-wrap gap-2", stage && "justify-center")}>
        {shown.map((g) => (
          <li
            key={g.text}
            className={cn(
              "inline-flex max-w-full items-center gap-2 rounded-xl font-semibold",
              stage ? "px-4 py-2 font-display text-xl" : "px-2.5 py-1 text-[13.5px]",
              g.right
                ? "bg-lime-200 text-lime-950"
                : stage
                  ? "bg-white text-ink"
                  : "bg-surface-2 text-fg ring-1 ring-inset ring-border",
            )}
          >
            <span className="min-w-0 break-words">{g.text}</span>
            <span className="shrink-0 tabular-nums opacity-60">×{g.count}</span>
            {onMark && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onMark(g.text, !g.right)}
                className={cn("inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-0.5 text-[12.5px] font-bold disabled:opacity-50", g.right ? "hover:bg-black/10" : "bg-lime-300 text-ink hover:bg-lime-400")}
                aria-label={g.right ? `Mos e prano “${g.text}”` : `Prano “${g.text}” si të saktë`}
                title={g.right ? "Mos e prano si të saktë" : "Prano si të saktë: kush e shkroi merr pikët"}
              >
                {g.right ? <X className="h-3.5 w-3.5" aria-hidden /> : <><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> Prano</>}
              </button>
            )}
          </li>
        ))}
        {!groups.length && <li className={cn(stage ? "text-lg text-white/75" : "text-sm text-muted")}>Askush nuk shkroi përgjigje.</li>}
      </ul>
      {stage && wrong.length > 0 && (
        <button
          type="button"
          onClick={() => setShowWrong((s) => !s)}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink/60 px-4 py-2 font-display font-semibold text-white ring-1 ring-inset ring-white/15 hover:bg-ink/80"
        >
          {showWrong ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          {showWrong ? "Fshih përgjigjet e tjera" : `Shfaq përgjigjet e tjera (${wrong.length})`}
        </button>
      )}
    </div>
  );
}
