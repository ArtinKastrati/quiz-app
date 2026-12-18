import type { AvatarBadge } from "@/lib/awards";
import { cn } from "@/lib/cn";

/**
 * A player's animal (or the first letter of their name), with the badges
 * they have earned stuck around it.
 */
export function PlayerAvatar({
  avatar,
  nickname,
  badges = [],
  size = "md",
  className,
  badgeDelayMs = 0,
}: {
  avatar?: string | null;
  nickname: string;
  badges?: AvatarBadge[];
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  badgeDelayMs?: number;
}) {
  const box = { sm: "h-9 w-9 text-xl", md: "h-12 w-12 text-3xl", lg: "h-16 w-16 text-4xl", xl: "h-28 w-28 text-7xl" }[size];
  const badgeBox = size === "xl" ? "h-10 w-10 text-2xl" : size === "lg" ? "h-7 w-7 text-base" : "h-6 w-6 text-sm";
  const onFire = badges.some((b) => b.emoji === "🔥");
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span
        className={cn(
          "flex items-center justify-center rounded-full leading-none",
          avatar ? "bg-white/90" : "bg-indigo-500 font-display font-bold text-white",
          onFire && "animate-fire-aura",
          box,
        )}
        aria-hidden
      >
        {avatar ? <span className="-mt-[0.06em]">{avatar}</span> : <span className="text-[0.55em]">{nickname.trim().charAt(0).toUpperCase() || "?"}</span>}
      </span>
      {badges.length > 0 && (
        <span
          className={cn(
            "absolute flex gap-0.5",
            // Small avatars wear their badges in a row on top, big ones down the side.
            size === "sm" || size === "md" ? "-top-3.5 left-1/2 -translate-x-1/2 flex-row" : "-right-2 -top-2 flex-col",
          )}
        >
          {badges.slice(0, 3).map((b, i) => (
            <span
              key={b.emoji}
              title={b.label}
              className={cn("flex animate-pop-in items-center justify-center rounded-full bg-ink/85 leading-none shadow ring-2 ring-white/80", badgeBox)}
              style={{ animationDelay: `${badgeDelayMs + i * 150}ms` }}
            >
              <span aria-hidden>{b.emoji}</span>
              <span className="sr-only">{b.label}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

const HAPPY = ["Bravo!", "Shumë mirë!", "E dija!", "Super!", "Jam në formë!", "Lehtë fare!"];
const SAD = ["S'ka gjë!", "Herën tjetër!", "Mos u dorëzo!", "Hmm… afër!", "Do e kap tjetrën!"];
const SLEEPY = ["Zzz… 😴", "Më zuri gjumi!"];

/** What the player's animal says after a question (the same for one question every time). */
export function avatarLine(result: "right" | "wrong" | "none", opts: { index: number; streak?: number | null; double?: boolean }) {
  if (result === "right" && (opts.streak ?? 0) >= 3) return `Jam zjarr! ${opts.streak} radhazi 🔥`;
  if (result === "right" && opts.double) return "Pikë dyfish! 💰";
  const list = result === "right" ? HAPPY : result === "wrong" ? SAD : SLEEPY;
  return list[Math.abs(opts.index * 7 + 3) % list.length];
}

/** The player's animal reacting to their result: it jumps or wobbles and says something. */
export function AvatarReaction({
  avatar,
  nickname,
  result,
  line,
  badges = [],
}: {
  avatar: string;
  nickname: string;
  result: "right" | "wrong" | "none";
  line: string;
  badges?: AvatarBadge[];
}) {
  return (
    <div className="relative mx-auto flex w-fit flex-col items-center">
      <span className="mb-2 max-w-56 animate-bubble rounded-2xl bg-white px-3 py-1.5 font-display text-lg font-bold leading-tight text-ink shadow-[0_3px_0_0_rgb(0_0_0/0.2)] after:absolute after:-bottom-1.5 after:left-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:rotate-45 after:bg-white relative">
        {line}
      </span>
      <span className={cn("inline-block", result === "right" ? "animate-avatar-happy" : result === "wrong" ? "animate-avatar-sad" : "opacity-80 grayscale-[40%]")}>
        <PlayerAvatar avatar={avatar} nickname={nickname} badges={badges} size="xl" badgeDelayMs={900} />
      </span>
    </div>
  );
}
