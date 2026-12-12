import { FloatingShapes, GrapeBackdrop } from "@/components/decor";
import { cn } from "@/lib/cn";

/**
 * Full-screen grape backdrop for live games (host projector screen and
 * player devices). Forces the dark design tokens regardless of theme.
 */
export function Stage({ children, className, shapes = true }: { children: React.ReactNode; className?: string; shapes?: boolean }) {
  return (
    <div className={cn("dark relative min-h-screen bg-[#1f0b4d] text-fg", className)} style={{ colorScheme: "dark" }}>
      <div className="fixed inset-0">
        <GrapeBackdrop />
        {shapes && <FloatingShapes faint />}
      </div>
      <div className="relative flex min-h-screen flex-col">{children}</div>
    </div>
  );
}
