import { ANSWER_STYLES } from "@/lib/answers";
import { cn } from "@/lib/cn";

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initialsOf(title: string) {
  const words = title
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  return ((words[0]?.[0] ?? "Q") + (words[1]?.[0] ?? "")).toUpperCase();
}

/** Coloured tile with the quiz's initials; the colour is stable per quiz. */
export function QuizAvatar({ id, title, size = "md" }: { id: string; title: string; size?: "sm" | "md" }) {
  const style = ANSWER_STYLES[hash(id) % ANSWER_STYLES.length];
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl font-display font-bold",
        size === "sm" ? "h-10 w-10 text-sm" : "h-11 w-11 text-[15px]",
        style.tile.split(" ")[0],
        style.text,
      )}
      aria-hidden
    >
      {initialsOf(title)}
    </span>
  );
}

/** Playful cover for quiz cards: the quiz colour, its icon and a pattern. */
export function QuizCover({ id, title, children }: { id: string; title: string; children?: React.ReactNode }) {
  const i = hash(id) % ANSWER_STYLES.length;
  const { Icon, text } = ANSWER_STYLES[i];
  return (
    <div className={cn("relative h-28 overflow-hidden rounded-t-[14px]", ANSWER_STYLES[i].tile.split(" ")[0], text)}>
      <Icon className="absolute -right-4 -top-6 h-32 w-32 rotate-12 fill-current opacity-20" aria-hidden />
      <Icon className="absolute bottom-3 left-[38%] h-8 w-8 -rotate-12 fill-current opacity-15" aria-hidden />
      <span className="absolute bottom-3 left-4 font-display text-4xl font-bold opacity-95 drop-shadow-sm">{initialsOf(title)}</span>
      {children}
    </div>
  );
}
