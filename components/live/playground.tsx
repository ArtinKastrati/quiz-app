"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Animal } from "@/components/avatar/animal";
import { Fireworks } from "@/components/festive/scenery";
import { useWinter } from "@/components/festive/use-festive";
import { cn } from "@/lib/cn";
import type { LivePlayer } from "@/lib/live";
import { sounds } from "@/lib/sound";
import { useStageSignals, type Move } from "@/lib/stage-signals";

type Act = Move | "hit";
const ACT_CLASS: Record<Act, string> = {
  jump: "animate-act-jump",
  dance: "animate-act-dance",
  spin: "animate-act-spin",
  throw: "animate-act-throw",
  hit: "animate-act-hit",
};
const ACT_MS: Record<Act, number> = { jump: 900, dance: 1400, spin: 900, throw: 500, hit: 1500 };
const PARTY_MS = 9000;
/** Animals drawn with a body; the rest of a huge class is counted. */
const MAX_ON_STAGE = 40;

/**
 * The lobby as a playground: every student's animal stands on the stage and
 * does what its owner taps on the phone. Every tap also charges the class's
 * energy, and a full charge lights the tree (or starts the disco).
 */
export function Playground({
  gameId,
  players,
  interactive,
  onKick,
}: {
  gameId: string;
  players: LivePlayer[];
  interactive: boolean;
  onKick: (playerId: string) => void;
}) {
  const winter = useWinter();
  const area = useRef<HTMLDivElement>(null);
  const spots = useRef(new Map<string, HTMLElement>());
  const [acts, setActs] = useState<Record<string, { act: Act; n: number }>>({});
  const [energy, setEnergy] = useState(0);
  const [party, setParty] = useState(false);
  const partyRef = useRef(false);
  const counter = useRef(0);
  const target = Math.max(12, players.length * 5);
  const onStage = players.slice(0, MAX_ON_STAGE);

  const perform = useCallback((id: string, act: Act) => {
    const n = ++counter.current;
    setActs((a) => ({ ...a, [id]: { act, n } }));
    window.setTimeout(() => {
      setActs((a) => {
        if (a[id]?.n !== n) return a;
        const rest = { ...a };
        delete rest[id];
        return rest;
      });
    }, ACT_MS[act]);
  }, []);

  /** Throws a ball in an arc from one animal to another. */
  const launch = useCallback(
    (fromId: string) => {
      const box = area.current?.getBoundingClientRect();
      const from = spots.current.get(fromId)?.getBoundingClientRect();
      const others = [...spots.current.keys()].filter((id) => id !== fromId);
      const toId = others[Math.floor(Math.random() * others.length)];
      const to = toId ? spots.current.get(toId)?.getBoundingClientRect() : null;
      if (!area.current || !box || !from || !to) return;
      const x0 = from.left + from.width * 0.8 - box.left;
      const y0 = from.top + from.height * 0.45 - box.top;
      const dx = to.left + to.width / 2 - box.left - x0;
      const dy = to.top + to.height * 0.35 - box.top - y0;
      const ball = document.createElement("span");
      ball.className = cn("pointer-events-none absolute z-20 h-5 w-5 rounded-full", winter ? "bg-white shadow-[0_0_10px_2px_rgb(255_255_255/0.6)]" : "bg-[#ff5fa8] shadow-[inset_-3px_-3px_0_rgb(0_0_0/0.2)]");
      ball.style.left = `${x0}px`;
      ball.style.top = `${y0}px`;
      area.current.appendChild(ball);
      const height = 60 + Math.abs(dx) * 0.22;
      const frames = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        return { transform: `translate(${dx * t}px, ${dy * t - 4 * height * t * (1 - t)}px)` };
      });
      const flight = ball.animate(frames, { duration: 450 + Math.abs(dx) * 0.5, easing: "linear" });
      flight.onfinish = () => {
        ball.remove();
        sounds.splat();
        perform(toId, "hit");
      };
    },
    [perform, winter],
  );

  useStageSignals(gameId, interactive, (signal) => {
    if (!("move" in signal) || !players.some((p) => p.id === signal.player)) return;
    perform(signal.player, signal.move);
    if (signal.move === "throw") launch(signal.player);
    else sounds.boing();
    if (partyRef.current) return;
    setEnergy((e) => e + 1);
  });

  // A full charge starts the party; afterwards the class can charge it again.
  useEffect(() => {
    if (energy < target || partyRef.current) return;
    partyRef.current = true;
    setParty(true);
    sounds.fanfare();
    window.setTimeout(() => {
      partyRef.current = false;
      setParty(false);
      setEnergy(0);
    }, PARTY_MS);
  }, [energy, target]);

  const charge = party ? 1 : Math.min(1, energy / target);
  const size = players.length <= 6 ? "w-28 xl:w-32" : players.length <= 12 ? "w-24" : players.length <= 24 ? "w-[5.5rem]" : "w-[5rem]";
  const crowded = players.length > 12;

  return (
    <section
      ref={area}
      aria-label={`${players.length} lojtarë`}
      className={cn(
        "relative flex min-h-72 w-full flex-1 flex-col overflow-hidden rounded-[32px] border-2 border-white/10 bg-white/[0.05]",
        party && "ring-4 ring-[#ffd23f]/80",
      )}
    >
      {/* Ground and centrepiece */}
      <div aria-hidden className={cn("absolute inset-x-0 bottom-0 h-[38%] rounded-t-[50%_40%]", winter ? "bg-gradient-to-b from-[#cfe6ff] to-[#8db8e8]" : "bg-gradient-to-b from-[#7a4bdc] to-[#4b1ba6]")} />
      {winter ? <ChristmasTree charge={charge} party={party} /> : <DiscoBall charge={charge} party={party} />}
      {party && winter && <Fireworks />}

      <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-4">
        <p className="font-display text-lg font-semibold text-white">
          {players.length} {players.length === 1 ? "lojtar" : "lojtarë"}
        </p>
        {interactive && players.length > 0 && (
          <div className="flex items-center gap-2.5" title="Çdo lëvizje nga telefonat e mbush energjinë e klasës">
            <Sparkles className="h-4 w-4 text-[#ffd23f]" aria-hidden />
            <span className="font-display text-sm font-semibold text-white">{party ? (winter ? "Pema u ndez!" : "Festë!") : "Energjia e klasës"}</span>
            <span className="h-2.5 w-28 overflow-hidden rounded-full bg-black/30 sm:w-40" role="progressbar" aria-label="Energjia e klasës" aria-valuenow={Math.round(charge * 100)} aria-valuemin={0} aria-valuemax={100}>
              <span className="motion-transition block h-full rounded-full bg-gradient-to-r from-lime-300 to-[#ffd23f] transition-[width] duration-500" style={{ width: `${charge * 100}%` }} />
            </span>
          </div>
        )}
      </div>

      {players.length === 0 ? (
        <p className="relative z-10 mx-auto mb-6 mt-auto flex items-center gap-2.5 rounded-full bg-ink/60 px-5 py-2.5 font-display text-lg font-semibold text-white">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-300 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-lime-300" />
          </span>
          Në pritje të lojtarëve…
        </p>
      ) : (
        <ul className={cn("relative z-10 mt-auto flex flex-wrap items-end justify-center px-4 pb-5 pt-6", crowded ? "calm gap-x-1 gap-y-2" : "gap-x-4 gap-y-3")}>
          {onStage.map((p, i) => {
            const now = acts[p.id];
            return (
              <li key={p.id} className={cn("group relative flex animate-pop-in flex-col items-center", size)}>
                <div
                  ref={(el) => {
                    if (el) spots.current.set(p.id, el);
                    else spots.current.delete(p.id);
                  }}
                  key={now?.n ?? "idle"}
                  className={cn(
                    "relative origin-bottom",
                    !crowded ? "w-[78%]" : players.length <= 24 ? "w-[64%]" : "w-[56%]",
                    now ? ACT_CLASS[now.act] : party ? "animate-party" : "animate-idle-bob",
                    (party || now?.act === "dance" || now?.act === "jump") && "arms-up",
                    now?.act === "throw" && "arm-throw",
                  )}
                  style={now ? undefined : { animationDelay: `${-(i * 0.37) % 2.6}s` }}
                >
                  {p.avatar ? (
                    <Animal avatar={p.avatar} view="body" mood={now?.act === "hit" ? "sad" : now || party ? "happy" : "idle"} className="block h-auto w-full" />
                  ) : (
                    <span className="flex aspect-square w-full items-center justify-center rounded-full bg-indigo-500 font-display text-3xl font-bold text-white">{p.nickname.charAt(0).toUpperCase()}</span>
                  )}
                  {now?.act === "hit" && <Splat winter={winter} />}
                </div>
                <span className={cn("mt-1 flex items-center rounded-full bg-ink/80 py-0.5 font-display font-semibold text-white", crowded ? "max-w-full px-2 text-[12px]" : "max-w-[130%] px-2.5 text-[15px]")}>
                  <span className="truncate">{p.nickname}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onKick(p.id)}
                  className="absolute -right-1 top-0 rounded-full bg-white p-1.5 text-ink opacity-0 shadow transition hover:bg-red-500 hover:text-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                  aria-label={`Largo ${p.nickname}`}
                  title="Largo lojtarin"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={3} />
                </button>
              </li>
            );
          })}
          {players.length > MAX_ON_STAGE && (
            <li className="self-center rounded-full bg-ink/80 px-3 py-1 font-display font-semibold text-white">+ {players.length - MAX_ON_STAGE} të tjerë</li>
          )}
        </ul>
      )}
    </section>
  );
}

function Splat({ winter }: { winter: boolean }) {
  return (
    <svg viewBox="0 0 60 40" className="absolute left-[14%] top-[14%] w-[72%] animate-pop-in" aria-hidden>
      <path
        d="M30 3c6 0 8 6 14 5s9 4 7 9 5 7 1 12-9 2-13 6-9 3-12-1-9 1-13-3-1-8-4-12 1-9 6-9 8-7 14-7z"
        fill={winter ? "#ffffff" : "#ff8fc4"}
        fillOpacity=".93"
      />
      <circle cx="4" cy="8" r="2.500" fill={winter ? "#fff" : "#ff8fc4"} />
      <circle cx="56" cy="34" r="3" fill={winter ? "#fff" : "#ff8fc4"} />
    </svg>
  );
}

const TREE_BULBS = [
  [100, 62], [84, 84], [112, 88], [96, 108], [72, 112], [128, 116], [108, 134], [82, 138], [60, 148], [140, 148], [120, 162], [94, 166], [70, 176], [48, 184], [150, 182], [130, 192], [104, 194], [80, 200],
];
const BULB_COLORS = ["#ff5563", "#ffd23f", "#62e0ff", "#ff8fd0", "#ffffff"];

/** Its lights come on one by one as the class charges it up. */
function ChristmasTree({ charge, party }: { charge: number; party: boolean }) {
  const lit = Math.round(charge * TREE_BULBS.length);
  return (
    <svg viewBox="0 0 200 250" className="absolute bottom-[20%] left-1/2 h-[68%] max-h-80 -translate-x-1/2 overflow-visible" aria-hidden>
      <radialGradient id="tree-glow">
        <stop offset="0" stopColor="#ffe27a" stopOpacity=".75" />
        <stop offset="1" stopColor="#ffe27a" stopOpacity="0" />
      </radialGradient>
      {party && <circle cx="100" cy="130" r="170" fill="url(#tree-glow)" className="animate-soft-pulse" style={{ transformOrigin: "100px 130px" }} />}
      <rect x="88" y="206" width="24" height="32" fill="#7a4a24" />
      <path d="M100 22l42 60h-20l38 52h-22l40 76H22l40-76H40l38-52H58z" fill="#157a4a" />
      <path d="M100 22l42 60h-20l38 52h-22l40 76h-78z" fill="#0f6139" opacity=".55" />
      <path d="M66 92q34 18 62-2M52 142q50 24 92-4M36 198q64 22 126-4" stroke="#ffd23f" strokeOpacity=".75" strokeWidth="3" fill="none" strokeLinecap="round" />
      {TREE_BULBS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i < lit ? 5 : 3.6} fill={i < lit ? BULB_COLORS[i % 5] : "#0b4a2c"} className="motion-transition transition-all duration-500" style={i < lit ? { filter: `drop-shadow(0 0 5px ${BULB_COLORS[i % 5]})` } : undefined} />
      ))}
      <path
        d="M100 2l6 13 14 1.600-10.500 9.600 3 14L100 33l-12.500 7.200 3-14L80 16.600 94 15z"
        fill={charge >= 1 ? "#ffe27a" : "#b98a2c"}
        style={charge >= 1 ? { filter: "drop-shadow(0 0 12px #ffd23f)" } : undefined}
      />
      {[[34, 216, "#e3263a", "#ffd23f"], [140, 218, "#7432ee", "#c6f36b"]].map(([x, y, c, r]) => (
        <g key={x as number} transform={`translate(${x} ${y})`}>
          <rect width="30" height="24" rx="3" fill={c as string} />
          <path d="M15 0v24M0 9h30" stroke={r as string} strokeWidth="5" />
          <path d="M15 0c-12-12-14 2 0 0 14 2 12-12 0 0z" fill="none" stroke={r as string} strokeWidth="3.500" />
        </g>
      ))}
    </svg>
  );
}

function DiscoBall({ charge, party }: { charge: number; party: boolean }) {
  return (
    <div aria-hidden className="absolute inset-0">
      {party && (
        <div
          className="absolute left-1/2 top-16 aspect-square w-[150%] -translate-x-1/2 -translate-y-1/2 animate-rays-spin opacity-35"
          style={{ background: "repeating-conic-gradient(#ff5fa8 0 10deg,transparent 10deg 24deg,#62e0ff 24deg 34deg,transparent 34deg 48deg,#ffd23f 48deg 58deg,transparent 58deg 72deg)" }}
        />
      )}
      <svg viewBox="0 0 100 140" className="absolute left-1/2 top-0 h-36 -translate-x-1/2">
        <path d="M50 0v60" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
        <circle cx="50" cy="92" r="34" fill={party ? "#e9dcff" : "#8d78c9"} />
        <path d="M16 92h68M20 76h60M20 108h60M50 58v68M34 62q-12 30 0 60M66 62q12 30 0 60" stroke="#4b1ba6" strokeOpacity=".45" strokeWidth="2" fill="none" />
        <circle cx="50" cy="92" r="34" fill="none" stroke="#ffd23f" strokeWidth="5" strokeLinecap="round" pathLength={1} strokeDasharray={`${charge} 1`} transform="rotate(-90 50 92)" />
      </svg>
    </div>
  );
}
