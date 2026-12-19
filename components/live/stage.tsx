"use client";

import { FloatingShapes, GrapeBackdrop } from "@/components/decor";
import { StringLights, WinterBackdrop } from "@/components/festive/scenery";
import { WinterContext, useFestive } from "@/components/festive/use-festive";
import { cn } from "@/lib/cn";

/**
 * Full-screen backdrop for live games (host projector screen and player
 * devices). Forces the dark design tokens regardless of theme. `theme` is
 * the host's choice; without one the season decides.
 */
export function Stage({
  children,
  className,
  shapes = true,
  theme = null,
}: {
  children: React.ReactNode;
  className?: string;
  shapes?: boolean;
  theme?: "classic" | "winter" | null;
}) {
  const festive = useFestive();
  const winter = theme ? theme === "winter" : festive;
  return (
    <WinterContext.Provider value={winter}>
      <div className={cn("dark relative min-h-screen text-fg", winter ? "festive bg-[#0b1638]" : "no-festive bg-[#1f0b4d]", className)} style={{ colorScheme: "dark" }}>
        <div className="fixed inset-0">
          {winter ? (
            <div className="absolute inset-0 animate-fade-in">
              <WinterBackdrop />
              <StringLights swags={10} />
            </div>
          ) : (
            <>
              <GrapeBackdrop />
              {shapes && <FloatingShapes faint />}
            </>
          )}
        </div>
        <div className="relative flex min-h-screen flex-col">{children}</div>
      </div>
    </WinterContext.Provider>
  );
}
