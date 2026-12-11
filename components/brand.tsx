import Link from "next/link";
import { cn } from "@/lib/cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 12.5l2 2 4-4.5" />
        <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" strokeOpacity={0.55} />
      </svg>
    </span>
  );
}

export function Brand({ href = "/dashboard", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 text-[15px] font-semibold tracking-tight", light ? "text-white" : "text-fg")}>
      <BrandMark />
      QuizDesk
    </Link>
  );
}
