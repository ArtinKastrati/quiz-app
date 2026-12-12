import { Cloud, Flower2, Heart, Moon, Star, Zap, type LucideIcon } from "lucide-react";
import { cn } from "./cn";

/**
 * Quizzo answer tiles: each option has its own colour and icon, so players
 * can match the big screen to their phone at a glance.
 */
export interface AnswerStyle {
  name: string;
  /** Solid background + matching darker "press" shadow. */
  tile: string;
  hover: string;
  /** Text colour that reads well on the tile. */
  text: string;
  /** Soft tint for editors / light surfaces. */
  soft: string;
  Icon: LucideIcon;
}

export const ANSWER_STYLES: AnswerStyle[] = [
  { name: "Yll", tile: "bg-[#7432ee] shadow-[0_6px_0_0_#4b1ba6]", hover: "hover:bg-[#8247f5]", text: "text-white", soft: "bg-[#7432ee]/10 border-[#7432ee]/40", Icon: Star },
  { name: "Zemër", tile: "bg-[#ff6145] shadow-[0_6px_0_0_#b93a1f]", hover: "hover:bg-[#ff7a62]", text: "text-white", soft: "bg-[#ff6145]/10 border-[#ff6145]/40", Icon: Heart },
  { name: "Hënë", tile: "bg-[#0fae9e] shadow-[0_6px_0_0_#0b7469]", hover: "hover:bg-[#1cc0b0]", text: "text-white", soft: "bg-[#0fae9e]/10 border-[#0fae9e]/40", Icon: Moon },
  { name: "Rrufe", tile: "bg-[#ffbf1f] shadow-[0_6px_0_0_#b07d00]", hover: "hover:bg-[#ffca45]", text: "text-[#2a1800]", soft: "bg-[#ffbf1f]/15 border-[#ffbf1f]/60", Icon: Zap },
  { name: "Re", tile: "bg-[#e8479d] shadow-[0_6px_0_0_#a0246a]", hover: "hover:bg-[#ef62ad]", text: "text-white", soft: "bg-[#e8479d]/10 border-[#e8479d]/40", Icon: Cloud },
  { name: "Lule", tile: "bg-[#1f95f0] shadow-[0_6px_0_0_#1764a8]", hover: "hover:bg-[#3ea5f3]", text: "text-white", soft: "bg-[#1f95f0]/10 border-[#1f95f0]/40", Icon: Flower2 },
];

/** Small rounded badge with the option's icon. */
export function AnswerIcon({ index, className, iconClassName }: { index: number; className?: string; iconClassName?: string }) {
  const { Icon } = ANSWER_STYLES[index % ANSWER_STYLES.length];
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-xl bg-black/15", className)} aria-hidden>
      <Icon className={cn("h-5 w-5 fill-current", iconClassName)} strokeWidth={2.2} />
    </span>
  );
}

/** Display text for an option; legacy English true/false values are shown in Albanian. */
export function optionLabel(option: string) {
  if (option === "True") return "E vërtetë";
  if (option === "False") return "E gabuar";
  return option;
}
