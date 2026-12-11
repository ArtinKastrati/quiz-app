import { cn } from "@/lib/cn";

/**
 * Full-screen dark backdrop for live games (host projector screen and
 * player devices). Forces the dark design tokens regardless of theme.
 */
export function Stage({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("dark relative min-h-screen bg-[#0a0b16] text-fg", className)} style={{ colorScheme: "dark" }}>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(60% 45% at 50% -5%, rgb(99 102 241 / 0.28), transparent 70%), radial-gradient(45% 35% at 100% 100%, rgb(139 92 246 / 0.16), transparent 70%)",
        }}
      />
      <div className="relative flex min-h-screen flex-col">{children}</div>
    </div>
  );
}
