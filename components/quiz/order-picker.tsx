"use client";

import { ANSWER_STYLES, AnswerIcon } from "@/lib/answers";
import { cn } from "@/lib/cn";

/** Adds an option to the end of the order, or takes it out again. */
export function toggleOrder(order: number[], index: number) {
  return order.includes(index) ? order.filter((i) => i !== index) : [...order, index];
}

/** Tap the options in order: each gets its number, a second tap takes it out. */
export function OrderPicker({ options, order, onToggle, disabled }: { options: string[]; order: number[]; onToggle: (index: number) => void; disabled?: boolean }) {
  return (
    <ul className="grid gap-2.5" aria-label="Rendit përgjigjet">
      {options.map((option, i) => {
        const place = order.indexOf(i);
        const placed = place >= 0;
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => onToggle(i)}
              disabled={disabled}
              aria-pressed={placed}
              aria-label={placed ? `${option}, vendi ${place + 1}. Hiqe nga radha` : `${option}. Vendose në vendin ${order.length + 1}`}
              className={cn(
                "flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left font-display text-lg font-semibold transition-[filter,transform] active:translate-y-[3px] active:shadow-none",
                ANSWER_STYLES[i].tile,
                ANSWER_STYLES[i].text,
                placed && "ring-4 ring-white",
                order.length > 0 && !placed && "brightness-[0.8]",
              )}
            >
              {placed ? (
                <span className="flex h-10 w-10 shrink-0 animate-pop-in items-center justify-center rounded-full bg-white text-2xl font-bold tabular-nums text-ink">{place + 1}</span>
              ) : (
                <AnswerIcon index={i} className="h-10 w-10 rounded-full" />
              )}
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{option}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The right order, with the place the student gave to each item that is elsewhere. */
export function OrderResult({ correct, mine, className }: { correct: string[]; mine?: string[] | null; className?: string }) {
  return (
    <ol className={cn("space-y-1.5 text-left text-[15px] font-semibold", className)} aria-label="Radha e saktë">
      {correct.map((option, i) => {
        const wrong = Boolean(mine?.length) && mine![i] !== option;
        return (
          <li key={i} className={cn("flex items-center gap-2.5 rounded-xl px-2.5 py-2", wrong ? "bg-red-100 text-red-900" : "bg-lime-100 text-lime-950")}>
            <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold tabular-nums text-white", wrong ? "bg-red-700" : "bg-lime-800")}>{i + 1}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{option}</span>
            {wrong && <span className="shrink-0 text-[13px]">Ti: vendi {mine!.indexOf(option) + 1}</span>}
          </li>
        );
      })}
    </ol>
  );
}
