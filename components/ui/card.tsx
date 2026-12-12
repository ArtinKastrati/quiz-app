import { cn } from "@/lib/cn";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border-2 border-border bg-surface shadow-card", className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b-2 border-border px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[17px] font-semibold text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-[14px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
