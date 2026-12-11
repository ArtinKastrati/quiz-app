import { cn } from "@/lib/cn";

const PALETTE = [
  "bg-indigo-50 text-indigo-700 ring-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-900",
  "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900",
  "bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-900",
  "bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900",
  "bg-sky-50 text-sky-700 ring-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-900",
  "bg-violet-50 text-violet-700 ring-violet-100 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-900",
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Coloured tile with the quiz's initials; the colour is stable per quiz. */
export function QuizAvatar({ id, title, size = "md" }: { id: string; title: string; size?: "sm" | "md" }) {
  const words = title.trim().split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).map((w) => w.replace(/[^a-z0-9]/gi, ""));
  const initials = ((words[0]?.[0] ?? "Q") + (words[1]?.[0] ?? "")).toUpperCase();
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg font-semibold ring-1 ring-inset",
        size === "sm" ? "h-9 w-9 text-xs" : "h-10 w-10 text-[13px]",
        PALETTE[hash(id) % PALETTE.length],
      )}
      aria-hidden
    >
      {initials}
    </span>
  );
}
