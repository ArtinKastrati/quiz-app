import { useId } from "react";
import { cn } from "@/lib/cn";
import { parseLook } from "@/lib/outfits";
import { Cape, Glasses, Hat, Neck, Wings } from "./clothes";
import { BODY, FOOT_COLORS, SPECIES, pair, type Paint, type Species } from "./species";

export type Mood = "idle" | "happy" | "sad" | "sleep" | "think";
/**
 * head: only the head. bust: head and shoulders inside a circle the size of
 * the picture (hats stick out). body: standing on two feet. The rest are
 * close-ups for the dressing room.
 */
export type View = "head" | "bust" | "body" | "hat" | "glasses" | "neck";

const VIEW_BOX: Record<View, string> = {
  head: "2 -2 116 116",
  bust: "-5 -8 130 130",
  body: "-2 -26 124 190",
  hat: "7 -24 106 106",
  glasses: "12 14 96 96",
  neck: "17 70 86 86",
};

const INK = "#24143f";

const Gradient = ({ id, colors: [from, to] }: { id: string; colors: [string, string] }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset=".08" stopColor={from} />
    <stop offset=".95" stopColor={to} />
  </linearGradient>
);

function Eyes({ s, mood, fill }: { s: Species; mood: Mood; fill: string }) {
  const { x, y } = s.eye ?? { x: 18.5, y: 63 };
  const closed = mood === "happy" || mood === "sleep";
  // Closed eyes on panda patches need light lines.
  const lid = s.eyeball === "rim" ? "#ffffff" : INK;
  const one = (cx: number, side: 1 | -1) => (
    <>
      {s.eyeball === "ball" && <circle cx={cx} cy={y} r="13.500" fill="#fff" stroke={s.line} strokeWidth="2" />}
      {closed ? (
        <path d={mood === "happy" ? `M${cx - 8} ${y + 3.5}q8 -12.500 16 0` : `M${cx - 8} ${y}q8 8 16 0`} fill="none" stroke={lid} strokeWidth="4.2" strokeLinecap="round" />
      ) : (
        <>
          {s.eyeball === "rim" && <ellipse cx={cx} cy={y} rx="9.6" ry="11" fill="#fff" />}
          <ellipse cx={cx} cy={y} rx={s.eyeball ? 8.2 : 8.8} ry={s.eyeball ? 9.4 : 10.8} fill={fill} />
          <ellipse cx={mood === "think" ? cx + 2.6 : cx - 2.6} cy={y - (mood === "think" ? 5 : 3.8)} rx="3.4" ry="3.9" fill="#fff" />
          <circle cx={mood === "think" ? cx - 3 : cx + 3.2} cy={y + 4.2} r="1.9" fill="#fff" opacity=".9" />
          {mood === "sad" && <path d={`M${cx - 9} ${y + 6.5}q9 6 18 0`} stroke="#8fdcff" strokeWidth="3.4" fill="none" strokeLinecap="round" opacity=".95" />}
        </>
      )}
      {s.lashes && <path d={`M${cx + side * -8.5} ${y - 4.5}l${side * -5} -3.500M${cx + side * -6.5} ${y - 8}l${side * -3.5} -5`} stroke={INK} strokeWidth="2.4" strokeLinecap="round" />}
    </>
  );
  const browY = y - 15;
  return (
    <>
      <g className={mood === "idle" || mood === "think" ? "avatar-blink" : undefined} style={{ transformOrigin: `60px ${y}px` }}>
        {one(60 - x, 1)}
        {one(60 + x, -1)}
      </g>
      {mood === "sad" && (
        <>
          {pair(<path d={`M${60 - x - 8} ${browY + 2}q7 -1 13 -6`} fill="none" stroke={s.eyeball === "rim" ? "#312b49" : INK} strokeWidth="3.4" strokeLinecap="round" />)}
          <path d={`M${60 + x + 8} ${y + 11}c-5 7 -5 12 0 12s5 -5 0 -12z`} fill="#6fd0ff" stroke="#2b9fdc" strokeWidth="1.4" />
        </>
      )}
      {mood === "think" && (
        <path
          d={`M${60 - x - 7} ${browY}q6 -4 12 -2M${60 + x - 6} ${browY - 3}q6 -6 13 0`}
          fill="none"
          stroke={s.eyeball === "rim" ? "#312b49" : s.eyeball ? s.line : INK}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}
      {mood === "happy" && !s.eyeball && pair(<path d={`M${60 - x - 6} ${browY}q6 -5 12 -1`} fill="none" stroke={s.line} strokeWidth="2.6" strokeLinecap="round" opacity=".7" />)}
    </>
  );
}

function Nose({ s }: { s: Species }) {
  if (s.beak || s.nose === "none") return null;
  if (s.nose === "big")
    return (
      <>
        <path d="M60 60c8 0 10 8 10 15 0 8-4 12-10 12s-10-4-10-12c0-7 2-15 10-15z" fill="#3a3352" />
        <ellipse cx="56.500" cy="67" rx="3" ry="4.500" fill="#fff" opacity=".45" />
      </>
    );
  return (
    <>
      <path d="M53.500 74.500q6.500-4.500 13 0c1 3-3 7.500-6.500 7.500s-7.500-4.500-6.500-7.500z" fill={s.nose === "pink" ? "#ff6f91" : INK} />
      <ellipse cx="57.500" cy="75" rx="2.400" ry="1.300" fill="#fff" opacity=".7" />
    </>
  );
}

function Mouth({ s, mood }: { s: Species; mood: Mood }) {
  const line = { fill: "none", stroke: INK, strokeWidth: 2.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (s.beak) {
    const open = mood === "happy";
    return (
      <>
        {open && <path d="M53 80h14q-1 13-7 13t-7-13z" fill="#8c1f3f" stroke="#b25c00" strokeWidth="2" />}
        {open && <path d="M56 89q4-4 8 0-2 3.500-4 3.500t-4-3.500z" fill="#ff8aa3" />}
        <path d={open ? "M49 78c3-7 19-7 22 0 0 4-7 7-11 7s-11-3-11-7z" : "M49 77c3-7 19-7 22 0 0 5-7 12-11 12s-11-7-11-12z"} fill="#ffb02e" stroke="#b25c00" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M54 75.500q4-2.500 8-1.500" fill="none" stroke="#ffe09a" strokeWidth="2.4" strokeLinecap="round" />
      </>
    );
  }
  const y = s.nose === "big" ? 90 : s.mouth === "tiny" ? 85 : s.mouth === "wide" ? 80 : 84;
  if (mood === "sleep") return <ellipse cx="60" cy={y + 4} rx="4" ry="4.600" fill="#8c1f3f" />;
  if (mood === "sad") return <path d={`M51 ${y + 8}q9 -9 18 0`} {...line} />;
  if (mood === "think") return <ellipse cx="63" cy={y + 4} rx="3.600" ry="3.200" fill="#8c1f3f" stroke={INK} strokeWidth="2.2" />;
  if (mood === "happy") {
    const w = s.mouth === "wide" ? 17 : s.mouth === "tiny" ? 8 : 11;
    const h = s.nose === "big" ? 8 : 14;
    return (
      <>
        <path d={`M${60 - w} ${y}q${w} 4 ${2 * w} 0q-1 ${h} -${w} ${h}t-${w} -${h}z`} fill="#8c1f3f" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <path d={`M${60 - w * 0.55} ${y + h - 4}q${w * 0.55} -5 ${w * 1.1} 0q-${w * 0.4} 3.600 -${w * 0.55} 3.600t-${w * 0.55} -3.600z`} fill="#ff7f9b" />
        {s.teeth && <path d={`M56 ${y + 2}h8v5h-8zM60 ${y + 2}v5`} fill="#fff" stroke="#d9cfe6" strokeWidth=".8" />}
        {s.fang && <path d={`M52.500 ${y + 1}l2.500 5 2.500 -4z`} fill="#fff" />}
      </>
    );
  }
  if (s.mouth === "wide") return <path d={`M41 ${y}q19 13 38 0M39 ${y + 2}l3 -4M81 ${y + 2}l-3 -4`} {...line} />;
  if (s.mouth === "tiny") return <path d={`M54 ${y}q6 7 12 0`} {...line} />;
  return (
    <>
      {s.teeth && <path d={`M56.500 ${y + 4}h7v5q-3.500 1.500 -7 0zM60 ${y + 4}v5.500`} fill="#fff" stroke="#cdb3c4" strokeWidth="1" />}
      {s.fang && <path d={`M51.500 ${y + 4}l2.500 5 2.500 -4z`} fill="#fff" stroke="#e0cdb8" strokeWidth=".6" />}
      <path d={`M60 ${y - 3}v3M50.500 ${y}q4.750 7.500 9.500 0 4.750 7.500 9.500 0`} {...line} />
    </>
  );
}

/**
 * One of the Quizzo animals in its outfit, as an SVG (so it looks the same
 * on every device). Unknown avatars fall back to the plain character.
 */
export function Animal({ avatar, mood = "idle", view = "head", className }: { avatar: string; mood?: Mood; view?: View; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const look = parseLook(avatar);
  const s = SPECIES[look.animal];
  if (!s) return <span className={cn("flex items-center justify-center", className)}>{look.animal}</span>;
  const url = (name: string) => `url(#${id}${name})`;
  const paint: Paint = (name) => url(name);
  const eye = s.eye ?? { x: 18.5, y: 63 };
  const standing = view !== "head" && view !== "hat" && view !== "glasses";
  const outlined = { stroke: s.line, strokeWidth: 2.6, strokeLinejoin: "round" as const };
  const feet = FOOT_COLORS[look.animal];

  return (
    <svg viewBox={VIEW_BOX[view]} className={cn(view === "neck" ? "overflow-hidden" : "overflow-visible", className)} aria-hidden>
      <defs>
        <Gradient id={`${id}fur`} colors={s.fur} />
        <Gradient id={`${id}light`} colors={s.light} />
        <Gradient id={`${id}limb`} colors={s.limb} />
        <Gradient id={`${id}ear`} colors={s.ear} />
        {s.extra && <Gradient id={`${id}extra`} colors={s.extra} />}
        {feet && <Gradient id={`${id}feet`} colors={feet} />}
        <linearGradient id={`${id}eye`} x1="0" y1="0" x2="0" y2="1">
          <stop offset=".35" stopColor={INK} />
          <stop offset="1" stopColor={s.iris} />
        </linearGradient>
        <radialGradient id={`${id}cheek`}>
          <stop offset=".1" stopColor={s.cheek ?? "#ff6f8f"} stopOpacity=".62" />
          <stop offset="1" stopColor={s.cheek ?? "#ff6f8f"} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}shine`}>
          <stop offset="0" stopColor="#fff" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}shade`} cx=".5" cy=".32" r=".68">
          <stop offset=".72" stopColor={s.line} stopOpacity="0" />
          <stop offset="1" stopColor={s.line} stopOpacity=".3" />
        </radialGradient>
        {view === "bust" && (
          <clipPath id={`${id}bust`}>
            <circle cx="60" cy="57" r="65" />
          </clipPath>
        )}
      </defs>

      {standing && (
        <g clipPath={view === "bust" ? url("bust") : undefined}>
          {view === "body" && <ellipse cx="60" cy="158" rx="37" ry="5" fill="#12082b" opacity=".2" />}
          {look.neck === "7" && <Cape id={id} />}
          {look.neck === "b" && <Wings id={id} />}
          {s.tail?.(paint)}
          {!s.noLimbs && (
            <>
              <path d={BODY} fill={url("fur")} {...outlined} />
              {s.belly?.(paint)}
              <path d={BODY} fill={url("shade")} />
              {pair(
                <>
                  <path d="M31 153c0-8 7-12 14-12s13 4 13 11c0 5-5 7-13 7s-14-1-14-6z" fill={feet ? url("feet") : url("limb")} {...outlined} />
                  <path d="M40 158v-4M47 158.500v-4" stroke={s.line} strokeWidth="2" strokeLinecap="round" opacity=".7" />
                </>,
              )}
              <g className="avatar-arm-l">
                <path d="M40 102c-9 2-17 13-19 25-1 8 8 11 12.500 5 3.500-6 6.500-11 9.500-17 3-6 2-13-3-13z" fill={url("limb")} {...outlined} />
              </g>
              <g className="avatar-arm-r">
                <path d="M80 102c9 2 17 13 19 25 1 8-8 11-12.500 5-3.500-6-6.500-11-9.500-17-3-6-2-13 3-13z" fill={url("limb")} {...outlined} />
              </g>
            </>
          )}
          {s.noLimbs && s.belly?.(paint)}
          {/* The head's shadow on the body */}
          <ellipse cx="60" cy="100" rx="18" ry="6.500" fill={s.line} opacity=".26" />
        </g>
      )}

      {s.behind?.(paint)}
      <path d={s.head} fill={url("fur")} {...outlined} />
      {s.face?.(paint)}
      <path d={s.head} fill={url("shade")} />
      <ellipse cx="44" cy="41" rx="21" ry="12" transform="rotate(-24 44 41)" fill={url("shine")} />
      {s.top?.(paint)}
      {pair(<ellipse cx="30" cy="80" rx="10" ry="7" fill={url("cheek")} />)}
      <Eyes s={s} mood={mood} fill={url("eye")} />
      <Nose s={s} />
      <Mouth s={s} mood={mood} />

      <g clipPath={view === "bust" ? url("bust") : undefined}>
        <g transform="translate(60 100)">
          <Neck code={look.neck} id={id} />
        </g>
      </g>
      <g transform={`translate(60 ${eye.y})`}>
        <Glasses code={look.glasses} x={eye.x} id={id} />
      </g>
      <g transform={`translate(60 ${s.hatY ?? 36}) scale(1.1)`}>
        <Hat code={look.hat} id={id} />
      </g>
    </svg>
  );
}
