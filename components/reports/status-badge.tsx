import { cn } from "@/lib/cn";
import type { LiveStatus } from "@/lib/live";

const STYLES: Record<LiveStatus, { label: string; cls: string }> = {
  finished: { label: "Përfunduar", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900" },
  lobby: { label: "Në pritje", cls: "bg-surface-2 text-muted ring-border" },
  question: { label: "Në lojë", cls: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900" },
  open: { label: "Sfidë e hapur", cls: "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-900" },
  reveal: { label: "Në lojë", cls: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900" },
};

export function StatusBadge({ status }: { status: LiveStatus }) {
  const s = STYLES[status] ?? STYLES.lobby;
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ring-1 ring-inset", s.cls)}>{s.label}</span>;
}
