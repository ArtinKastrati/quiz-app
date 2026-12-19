import { cn } from "@/lib/cn";

/** The same "random" number every time, so server and browser agree. */
const rand = (i: number, n: number) => {
  const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const round = (n: number) => Math.round(n * 10) / 10;

/**
 * Gently falling snow that fills its (positioned) parent: three tiled layers
 * of flakes, each a single animation, so it costs next to nothing even on an
 * old phone.
 */
export function Snow({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute -inset-x-1/4 -inset-y-[10%] rotate-[9deg]">
        <span className="snow snow-far" />
        <span className="snow snow-mid" />
        <span className="snow snow-near" />
      </div>
    </div>
  );
}

const BULBS = ["#ff5563", "#ffd23f", "#4ade80", "#38bdf8", "#f472b6"];

/** Coloured fairy lights hanging along the top edge of the parent. */
export function StringLights({ swags = 8, className }: { swags?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 top-0 h-7", className)}>
      {/* The wire, then the bulbs in two groups that blink in turn. */}
      {[0, 1, 2].map((layer) => (
        <span key={layer} className={cn("absolute inset-0 flex", layer === 1 && "light-group", layer === 2 && "light-group light-group-2")}>
          {Array.from({ length: swags }, (_, s) => (
            <span key={s} className={cn("relative h-full flex-1", s >= swags / 2 && "hidden sm:block")}>
              {layer === 0 ? (
                <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                  <path d="M0 0Q50 26 100 0" fill="none" stroke="#0c3b2a" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                </svg>
              ) : (
                [12, 31, 50, 69, 88].map((x, b) => {
                  if ((s * 5 + b) % 2 !== layer - 1) return null;
                  const color = BULBS[(s * 5 + b) % BULBS.length];
                  const t = x / 100;
                  return (
                    <span
                      key={x}
                      className="absolute h-2.5 w-[7px] -translate-x-1/2 rounded-b-full rounded-t-[3px]"
                      style={{ left: `${x}%`, top: round(2 * t * (1 - t) * 26), background: color, boxShadow: `0 2px 9px 2px ${color}` }}
                    />
                  );
                })
              )}
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

const Pine = ({ x, y, s, c }: { x: number; y: number; s: number; c: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-4" y="-6" width="8" height="12" fill="#1a2f55" />
    <path d="M0-86l22 32H12l18 26H16L36 0h-72l20-28h-14l18-26h-10z" fill={c} />
    <path d="M0-86l11 16q-11 8-22 0zM-21-54h0M0-54l14 20q-14 9-28 0z" fill="#fff" fillOpacity=".75" />
  </g>
);

function Deer({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`} fill="#0a1733">
      <ellipse cx="0" cy="0" rx="13" ry="6" />
      <path d="M9-3l8-12 7 2-6 14zM-10 3l-7 11M-5 4l-3 12M5 4l8 10M9 2l10 8" stroke="#0a1733" strokeWidth="3" strokeLinecap="round" />
      <path d="M19-14l-2-10M19-14l5-9M18-20l-5-3" stroke="#0a1733" strokeWidth="2" strokeLinecap="round" />
      <circle cx="26" cy="-11" r="2.4" fill="#ff4f5e" />
    </g>
  );
}

/** Santa's sleigh, crossing the sky every now and then. */
function Sleigh() {
  return (
    <svg viewBox="0 0 240 60" className="sleigh absolute left-0 top-[13%] w-44 sm:w-60">
      <g transform="translate(0 32)">
        <path d="M60-2q50-10 150-4" stroke="#0a1733" strokeWidth="1.5" fill="none" />
        <path d="M12-10q4 18 20 18h26q8 0 8-12" fill="#0a1733" />
        <path d="M8 15h56q8 0 8-7M22 8v7M50 8v7" stroke="#0a1733" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="22" cy="-11" r="12" fill="#0a1733" />
        <circle cx="46" cy="-8" r="8" fill="#0a1733" />
        <path d="M38-14q4-14 18-8l4 5-6-1-1 5z" fill="#c81e36" />
        <Deer x={108} />
        <Deer x={152} />
        <Deer x={196} />
      </g>
    </svg>
  );
}

/** A winter night: moon, stars, snowy hills, pines, and falling snow. */
export function WinterBackdrop({ scene = true, className }: { scene?: boolean; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      style={{
        background:
          "radial-gradient(60% 45% at 20% 12%, rgb(94 234 212 / 0.2), transparent 70%), radial-gradient(50% 40% at 70% 5%, rgb(138 77 251 / 0.4), transparent 70%), linear-gradient(#0b1638, #16306a 55%, #27508f)",
      }}
    >
      {[0, 1].map((group) => (
        <span key={group} className={cn("absolute inset-0", group === 1 && "light-stars")}>
          {Array.from({ length: 34 }, (_, i) =>
            i % 2 === group ? (
              <span
                key={i}
                className="absolute rounded-full bg-white"
                style={{
                  left: `${round(rand(i, 11) * 100)}%`,
                  top: `${round(rand(i, 12) * 55)}%`,
                  width: round(1.5 + rand(i, 13) * 2),
                  height: round(1.5 + rand(i, 13) * 2),
                }}
              />
            ) : null,
          )}
        </span>
      ))}
      {scene && (
        <>
          <span className="absolute right-[5%] top-[9%] h-12 w-12 rounded-full bg-[#fff7dc] shadow-[0_0_60px_18px_rgb(255_247_220/0.35)] sm:right-[1.5%] sm:top-[12%] sm:h-24 sm:w-24">
            <span className="absolute left-[22%] top-[28%] h-[18%] w-[18%] rounded-full bg-[#eadfb8]/70" />
            <span className="absolute left-[55%] top-[52%] h-[24%] w-[24%] rounded-full bg-[#eadfb8]/70" />
          </span>
          <Sleigh />
          <svg viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-40 w-full overflow-visible sm:h-56">
            <path d="M0 130q220-90 460-20t470-30 510 40v140H0z" fill="#244b87" />
            {[[70, 112, 0.7], [180, 92, 0.95], [255, 90, 0.6], [1110, 88, 0.7], [1235, 100, 1], [1350, 118, 0.75]].map(([x, y, s]) => (
              <Pine key={x} x={x} y={y} s={s} c="#17406a" />
            ))}
            <path d="M0 190q260-70 560-20t880-20v110H0z" fill="#2f5f9f" />
            <Pine x={30} y={192} s={1.05} c="#1b5560" />
            <Pine x={1405} y={182} s={1.2} c="#1b5560" />
            <path d="M0 226q360-34 720-6t720-10v50H0z" fill="#4173b4" />
          </svg>
        </>
      )}
      <Snow />
    </div>
  );
}

const BURSTS = Array.from({ length: 7 }, (_, i) => ({
  left: 10 + ((i * 37) % 82),
  top: 10 + ((i * 23) % 38),
  delay: round(i * 0.65),
  color: ["#ffd23f", "#ff5563", "#4ade80", "#38bdf8", "#f472b6", "#ffffff", "#c6f36b"][i],
}));

/** New Year's fireworks over the whole screen. */
export function Fireworks() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {BURSTS.map((b, i) => (
        <span key={i} className="absolute" style={{ left: `${b.left}%`, top: `${b.top}%` }}>
          {Array.from({ length: 18 }, (_, k) => (
            <span key={k} className="absolute" style={{ transform: `rotate(${k * 20}deg)` }}>
              <span
                className="firework block h-1.5 w-1.5 rounded-full"
                style={{ background: b.color, boxShadow: `0 0 8px 2px ${b.color}`, animationDelay: `${b.delay}s`, "--reach": `${k % 2 ? 130 : 85}px` } as React.CSSProperties}
              />
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
