import Link from "next/link";
import { cn } from "@/lib/cn";

/** The Quizzo mark: a tilted grape tile with a "Q" whose tail is a lime spark. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("h-9 w-9 shrink-0 overflow-visible", className)} aria-hidden>
      <g transform="rotate(-8 20 20)">
        <rect x="3" y="6" width="34" height="32" rx="11" fill="#3b1782" />
        <rect x="3" y="3" width="34" height="32" rx="11" fill="#7432ee" />
      </g>
      <circle cx="19" cy="18.5" r="8" fill="none" stroke="#fff" strokeWidth="4.6" />
      <path d="M23.6 23.2 29.4 29" stroke="#c6f36b" strokeWidth="4.6" strokeLinecap="round" />
      {/* A Santa hat during the holidays */}
      <g className="festive-only hidden festive:block" transform="translate(13 5.5) rotate(-14) scale(.36)">
        <path d="M-29 0C-27-34-2-48 22-34c12 7 18 16 19 26-9-9-14-10-19-8L27 0z" fill="#e3263a" />
        <rect x="-35" y="-7" width="70" height="15" rx="7.5" fill="#fff" />
        <circle cx="41" cy="-6" r="8" fill="#fff" />
      </g>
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
