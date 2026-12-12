import Link from "next/link";
import { cn } from "@/lib/cn";

/** The Quizzo mark: a tilted grape tile with a "Q" whose tail is a lime spark. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("h-9 w-9 shrink-0", className)} aria-hidden>
      <g transform="rotate(-8 20 20)">
        <rect x="3" y="6" width="34" height="32" rx="11" fill="#3b1782" />
        <rect x="3" y="3" width="34" height="32" rx="11" fill="#7432ee" />
      </g>
      <circle cx="19" cy="18.5" r="8" fill="none" stroke="#fff" strokeWidth="4.6" />
      <path d="M23.6 23.2 29.4 29" stroke="#c6f36b" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M31.5 5.5l1.1 2.5 2.5 1.1-2.5 1.1-1.1 2.5-1.1-2.5-2.5-1.1 2.5-1.1z" fill="#c6f36b" />
    </svg>
  );
}

export function Wordmark({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn("font-display text-[22px] font-bold leading-none tracking-tight", light ? "text-white" : "text-fg", className)}>
      quiz<span className={light ? "text-lime-300" : "text-indigo-600 dark:text-indigo-400"}>zo</span>
    </span>
  );
}

export function Brand({ href = "/dashboard", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="group flex items-center gap-2" aria-label="Quizzo">
      <BrandMark className="transition-transform group-hover:animate-wiggle" />
      <Wordmark light={light} />
    </Link>
  );
}
