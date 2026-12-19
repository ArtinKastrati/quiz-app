import { Cloud, Flower2, Heart, Moon, Star, Zap } from "lucide-react";
import { StringLights, WinterBackdrop } from "@/components/festive/scenery";
import { cn } from "@/lib/cn";

const SHAPES = [
  { Icon: Star, color: "text-[#ffbf1f]", pos: "left-[6%] top-[14%]", size: "h-10 w-10", rot: "-rotate-12", delay: "0s" },
  { Icon: Heart, color: "text-[#ff6145]", pos: "right-[8%] top-[10%]", size: "h-9 w-9", rot: "rotate-12", delay: "1.2s" },
  { Icon: Zap, color: "text-[#c6f36b]", pos: "left-[14%] bottom-[16%]", size: "h-11 w-11", rot: "rotate-6", delay: "2.1s" },
  { Icon: Moon, color: "text-[#3fd8c8]", pos: "right-[14%] bottom-[12%]", size: "h-9 w-9", rot: "-rotate-6", delay: "0.6s" },
  { Icon: Cloud, color: "text-[#f472b6]", pos: "left-[46%] top-[6%]", size: "h-8 w-8", rot: "rotate-3", delay: "1.7s" },
  { Icon: Flower2, color: "text-[#5cb8ff]", pos: "right-[40%] bottom-[5%]", size: "h-8 w-8", rot: "-rotate-12", delay: "2.6s" },
];

/** Floating, softly animated answer-icons used as playful background decoration. */
export function FloatingShapes({ className, faint = false }: { className?: string; faint?: boolean }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden classic-only festive:hidden", className)}>
      {SHAPES.map(({ Icon, color, pos, size, rot, delay }, i) => (
        <span key={i} className={cn("absolute", pos, rot)}>
          <Icon
            className={cn("animate-float fill-current", size, color, faint ? "opacity-[0.12]" : "opacity-80")}
            style={{ animationDelay: delay }}
            strokeWidth={1.5}
          />
        </span>
      ))}
    </div>
  );
}

/**
 * Deep grape backdrop with soft light spots, used by the home page and
 * banners. During the holidays a snowy night takes its place.
 */
export function GrapeBackdrop({ className, scene = false }: { className?: string; scene?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{
        background:
          "radial-gradient(55% 50% at 15% 0%, rgb(138 77 251 / 0.55), transparent 70%), radial-gradient(45% 45% at 100% 100%, rgb(255 97 69 / 0.22), transparent 70%), radial-gradient(35% 35% at 85% 10%, rgb(198 243 107 / 0.12), transparent 70%), #1f0b4d",
      }}
    >
      <div className="festive-only absolute inset-0 hidden festive:block">
        <WinterBackdrop scene={scene} />
        <StringLights />
      </div>
    </div>
  );
}
