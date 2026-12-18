import { Lightbulb } from "lucide-react";
import { cn } from "@/lib/cn";
import { QuestionText } from "./question-text";

/**
 * Why the answer is right. `stage` is for the dark live screens (host and
 * phone); the default suits the light/dark app pages and printouts.
 */
export function Explanation({ text, variant = "page", className }: { text?: string | null; variant?: "page" | "stage"; className?: string }) {
  const value = text?.trim();
  if (!value) return null;
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 text-left",
        variant === "stage"
          ? "rounded-2xl bg-white/95 px-4 py-3 text-ink shadow-[0_4px_0_0_rgb(0_0_0/0.2)]"
          : "rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
        className,
      )}
    >
      <Lightbulb className={cn("mt-0.5 shrink-0 text-amber-500", variant === "stage" ? "h-5 w-5" : "h-4 w-4")} aria-hidden />
      <p className={cn("min-w-0 break-words", variant === "stage" ? "font-display text-[17px] font-semibold leading-snug" : "text-[14px] leading-snug")}>
        <span className="sr-only">Shpjegimi: </span>
        <QuestionText text={value} />
      </p>
    </div>
  );
}
