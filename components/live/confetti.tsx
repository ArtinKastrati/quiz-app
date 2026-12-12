"use client";

const COLORS = ["#c6f36b", "#ffbf1f", "#ff6145", "#8a4dfb", "#12b5a5", "#ffffff", "#e8479d"];

/** Falling paper confetti for the podium. Pure CSS, no library. */
export function Confetti({ count = 90 }: { count?: number }) {
  // Deterministic "random" spread so each piece keeps its path across renders.
  const pieces = Array.from({ length: count }, (_, i) => {
    const rand = (n: number) => {
      const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    return {
      left: rand(1) * 100,
      delay: rand(2) * 1.8,
      duration: 2.8 + rand(3) * 2.4,
      drift: (rand(4) - 0.5) * 220,
      spin: 360 + rand(5) * 720,
      width: 7 + rand(6) * 7,
      round: rand(7) > 0.75,
      color: COLORS[i % COLORS.length],
    };
  });
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute -top-6 block"
          style={
            {
              left: `${p.left}%`,
              width: p.width,
              height: p.round ? p.width : p.width * 0.45,
              borderRadius: p.round ? "9999px" : "2px",
              background: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              "--drift": `${p.drift}px`,
              "--spin": `${p.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
