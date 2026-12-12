import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border-strong bg-surface px-6 py-14 text-center">
      <div className="mb-4 -rotate-6 rounded-2xl bg-lime-300 p-3.5 text-ink shadow-[0_4px_0_0_#4d7c0f]">
        <Icon className="h-7 w-7" aria-hidden />
      </div>
      <h3 className="text-xl font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-[15px] text-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
