import { cn } from "@/lib/cn";
import { parseLook } from "@/lib/outfits";
import { Glasses, Hat, Neck } from "./clothes";

export type Mood = "idle" | "happy" | "sad" | "sleep";

const INK = "#22143d";

interface Species {
  fur: string;
  /** Muzzle and belly. */
  light: string;
  /** Darker shade: arms and feet. */
  dark: string;
  behind?: React.ReactNode;
  face?: React.ReactNode;
  /** Drawn over the head but under the hat (horns, ears that hang). */
  top?: React.ReactNode;
  beak?: string;
  nose?: string;
  bigNose?: boolean;
  eyeY?: number;
  eyeX?: number;
  hatY?: number;
  cheeks?: string;
}

/** Draws something on the left and its mirror image on the right. */
const pair = (node: React.ReactNode) => (
  <>
    {node}
    <g transform="translate(120 0) scale(-1 1)">{node}</g>
  </>
);
const roundEar = (color: string, inner: string, x = 31, y = 37, r = 13) =>
  pair(
    <>
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x} cy={y} r={r * 0.55} fill={inner} />
    </>,
  );
const pointEar = (color: string, inner: string) =>
  pair(
    <>
      <path d="M24 56C18 36 18 20 24 13c10 3 22 13 29 24z" fill={color} />
      <path d="M28 44c-3-10-3-17-1-22 6 3 12 9 16 15z" fill={inner} />
    </>,
  );
const muzzle = (color: string, rx: number, ry: number) => <ellipse cx="60" cy="78" rx={rx} ry={ry} fill={color} />;

const MANE = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  return { x: (60 + Math.cos(a) * 40).toFixed(1), y: (64 + Math.sin(a) * 37).toFixed(1) };
});

/** The sixteen animals, drawn around one shared head so every outfit fits. */
const SPECIES: Record<string, Species> = {
  "🦊": {
    fur: "#ff8a3c",
    light: "#fff3e4",
    dark: "#d9601a",
    behind: pointEar("#ff8a3c", "#5b2a16"),
    face: <path d="M22 66c10-4 24 0 38 12 14-12 28-16 38-12-2 18-18 32-38 32S24 84 22 66z" fill="#fff3e4" />,
  },
  "🐼": {
    fur: "#ffffff",
    light: "#ffffff",
    dark: "#2b2440",
    behind: roundEar("#2b2440", "#463b66"),
    face: pair(<ellipse cx="44" cy="61" rx="11" ry="13" transform="rotate(18 44 61)" fill="#2b2440" />),
  },
  "🐯": {
    fur: "#ffb13d",
    light: "#fff6e5",
    dark: "#e08a12",
    behind: roundEar("#ffb13d", "#fff0d6"),
    face: (
      <>
        <path d="M60 32v12M49 33l2 9M71 33l-2 9" stroke="#4a2410" strokeWidth="4.5" strokeLinecap="round" />
        {pair(<path d="M24 60l9 3M25 72l8-1" stroke="#4a2410" strokeWidth="4.5" strokeLinecap="round" />)}
        {muzzle("#fff6e5", 19, 13)}
      </>
    ),
  },
  "🦁": {
    fur: "#ffc857",
    light: "#fff3d4",
    dark: "#b3591b",
    behind: (
      <>
        {MANE.map((m, i) => (
          <circle key={i} cx={m.x} cy={m.y} r="13" fill={i % 2 ? "#b3591b" : "#c96a25"} />
        ))}
        {roundEar("#ffc857", "#e89a2e", 32, 36, 10)}
      </>
    ),
    face: muzzle("#fff3d4", 18, 12),
  },
  "🐸": {
    fur: "#6fd04b",
    light: "#dcf7bf",
    dark: "#3f9a2b",
    eyeY: 38,
    eyeX: 19,
    hatY: 24,
    cheeks: "#ff9db0",
    nose: "none",
    behind: pair(<circle cx="41" cy="38" r="15" fill="#6fd04b" />),
    face: <ellipse cx="60" cy="84" rx="26" ry="12" fill="#dcf7bf" />,
    top: pair(
      <>
        <circle cx="41" cy="38" r="15" fill="#6fd04b" />
        <circle cx="41" cy="38" r="10.5" fill="#fff" />
      </>,
    ),
  },
  "🐵": {
    fur: "#a3673f",
    light: "#ffdfb8",
    dark: "#7c4726",
    behind: roundEar("#a3673f", "#ffdfb8", 21, 62, 13),
    face: (
      <path
        d="M60 46c-8-9-28-5-28 12 0 7 3 10 1 16-2 14 12 22 27 22s29-8 27-22c-2-6 1-9 1-16 0-17-20-21-28-12z"
        fill="#ffdfb8"
      />
    ),
  },
  "🐨": {
    fur: "#a9b4c7",
    light: "#e9eef6",
    dark: "#76839b",
    bigNose: true,
    behind: roundEar("#a9b4c7", "#f3d3dd", 23, 44, 18),
  },
  "🐰": {
    fur: "#fdf3f6",
    light: "#ffffff",
    dark: "#e7c3cf",
    nose: "#ff7fa3",
    behind: pair(
      <>
        <ellipse cx="40" cy="17" rx="10" ry="28" transform="rotate(-10 40 17)" fill="#fdf3f6" />
        <ellipse cx="40" cy="18" rx="5" ry="21" transform="rotate(-10 40 18)" fill="#ffb3c7" />
      </>,
    ),
  },
  "🐻": {
    fur: "#b87445",
    light: "#f5d9b5",
    dark: "#8a4f28",
    behind: roundEar("#b87445", "#f0bd90"),
    face: muzzle("#f5d9b5", 18, 13),
  },
  "🐶": {
    fur: "#f3cf9b",
    light: "#fff6e8",
    dark: "#9a5f34",
    face: (
      <>
        <ellipse cx="75" cy="59" rx="13" ry="15" fill="#d9a366" />
        {muzzle("#fff6e8", 18, 13)}
      </>
    ),
    top: pair(<path d="M32 36c-14-4-22 10-20 28 1 12 8 16 14 10 6-7 5-22 12-33z" fill="#9a5f34" />),
  },
  "🐱": {
    fur: "#ffd27a",
    light: "#fff6e0",
    dark: "#e69a35",
    nose: "#ff7f8f",
    behind: pointEar("#ffd27a", "#ff9fae"),
    face: (
      <>
        <path d="M60 33v8M51 34l2 7M69 34l-2 7" stroke="#e69a35" strokeWidth="4" strokeLinecap="round" />
        {muzzle("#fff6e0", 15, 10)}
        {pair(<path d="M34 76l-16-3M34 81l-16 3" stroke={INK} strokeOpacity=".45" strokeWidth="1.8" strokeLinecap="round" fill="none" />)}
      </>
    ),
  },
  "🦄": {
    fur: "#ffffff",
    light: "#ffe3f1",
    dark: "#c58bff",
    nose: "none",
    behind: (
      <>
        <path d="M84 30c24 6 30 36 18 62-8 8-22 6-20-4z" fill="#ff8ccf" />
        <path d="M86 34c16 12 18 34 6 56-6 2-12-2-10-8z" fill="#9b7bff" />
        {pointEar("#ffffff", "#ffc4e1")}
      </>
    ),
    face: <ellipse cx="60" cy="82" rx="21" ry="13" fill="#ffe3f1" />,
    top: (
      <>
        <path d="M60-6l8 40H52z" fill="#ffd23f" />
        <path d="M55.5 18l10-4M54 27l12-5M57 9l6-3" stroke="#e69a00" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M44 33c4-10 22-12 32-2-6 10-22 14-32 2z" fill="#ff8ccf" />
      </>
    ),
  },
  "🐙": {
    fur: "#ff7aa8",
    light: "#ffd0df",
    dark: "#d94b80",
    nose: "none",
    cheeks: "#ffd0df",
    behind: (
      <path
        d="M24 78c-10 8-14 20-6 24 6 2 8-6 12-8-2 10 0 18 8 18 6 0 5-9 9-12 1 9 4 14 13 14s12-5 13-14c4 3 3 12 9 12 8 0 10-8 8-18 4 2 6 10 12 8 8-4 4-16-6-24z"
        fill="#d94b80"
      />
    ),
    face: pair(<circle cx="36" cy="45" r="4" fill="#ffd0df" />),
  },
  "🐢": {
    fur: "#8ad17d",
    light: "#dff5cf",
    dark: "#4b8f4a",
    cheeks: "#ffb0a0",
    nose: "none",
    behind: (
      <>
        <ellipse cx="60" cy="72" rx="53" ry="40" fill="#7a5230" />
        <ellipse cx="60" cy="70" rx="47" ry="35" fill="#a8743f" />
        {pair(<path d="M20 54l12 10M13 74h14M22 94l10-8" stroke="#7a5230" strokeWidth="4" strokeLinecap="round" />)}
      </>
    ),
  },
  "🦉": {
    fur: "#9b7653",
    light: "#f7e3c3",
    dark: "#6d4d30",
    beak: "#ffb02e",
    behind: pair(<path d="M26 52C20 34 20 22 24 16c10 2 20 10 24 18z" fill="#6d4d30" />),
    face: pair(
      <>
        <circle cx="45" cy="61" r="17" fill="#f7e3c3" />
        <circle cx="45" cy="61" r="11.5" fill="#fff" />
      </>,
    ),
  },
  "🐧": {
    fur: "#33406b",
    light: "#ffffff",
    dark: "#1f2849",
    beak: "#ffa52e",
    cheeks: "#ffb3b3",
    face: <path d="M60 50c-8-10-28-6-28 14 0 20 14 32 28 32s28-12 28-32c0-20-20-24-28-14z" fill="#fff" />,
  },
};

function Eyes({ mood, x, y, light }: { mood: Mood; x: number; y: number; light: boolean }) {
  const main = light ? "#fff" : INK;
  const one = (cx: number, side: number) =>
    mood === "happy" || mood === "sleep" ? (
      <path d={mood === "happy" ? `M${cx - 6} ${y + 2}q6 -9 12 0` : `M${cx - 6} ${y}q6 6 12 0`} fill="none" stroke={main} strokeWidth="3.6" strokeLinecap="round" />
    ) : (
      <>
        <ellipse cx={cx} cy={y} rx="5.2" ry="6.2" fill={main} />
        <circle cx={cx + (light ? 0 : 1.8)} cy={y - (light ? 0 : 2.2)} r={light ? 3.4 : 1.9} fill={light ? INK : "#fff"} />
        {mood === "sad" && <path d={`M${cx - 7 * side} ${y - 8}l${13 * side} -5`} stroke={main} strokeWidth="3" strokeLinecap="round" />}
      </>
    );
  return (
    <g className={mood === "idle" ? "avatar-blink" : undefined} style={{ transformOrigin: `60px ${y}px` }}>
      {one(60 - x, 1)}
      {one(60 + x, -1)}
      {mood === "sad" && <path d={`M${60 + x + 6} ${y + 8}c-4 6 -4 10 0 10s4 -4 0 -10z`} fill="#62c8ff" />}
    </g>
  );
}

function Mouth({ mood, y }: { mood: Mood; y: number }) {
  if (mood === "happy")
    return (
      <>
        <path d={`M50 ${y - 2}h20q0 13 -10 13t-10 -13z`} fill="#8c1f3f" />
        <path d={`M54 ${y + 8}q6 -5 12 0 -2 3 -6 3t-6 -3z`} fill="#ff7f9b" />
      </>
    );
  if (mood === "sleep") return <ellipse cx="60" cy={y + 3} rx="3.5" ry="4" fill="#8c1f3f" />;
  return (
    <path
      d={mood === "sad" ? `M53 ${y + 6}q7 -8 14 0` : `M52 ${y}q4 5.5 8 0 4 5.5 8 0`}
      fill="none"
      stroke={INK}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/**
 * One of the Quizzo animals in its outfit, as an SVG (so it looks the same
 * on every device). With `body` it stands on two feet, otherwise only the
 * head shows. Unknown avatars fall back to the plain character.
 */
export function Animal({ avatar, mood = "idle", body = false, className }: { avatar: string; mood?: Mood; body?: boolean; className?: string }) {
  const look = parseLook(avatar);
  const s = SPECIES[look.animal];
  if (!s) return <span className={cn("flex items-center justify-center", className)}>{look.animal}</span>;
  const eyeY = s.eyeY ?? 60;
  const eyeX = s.eyeX ?? 15;
  return (
    <svg viewBox={body ? "0 -24 120 186" : "4 -2 112 112"} className={cn("overflow-visible", className)} aria-hidden>
      {look.neck === "7" && (
        <path
          d={body ? "M34 92C14 116 6 136 4 150q18 6 30-2 14 8 26 2 12 6 26-2 12 8 30 2c-2-14-10-34-30-58z" : "M34 88q-18 10-22 22h96q-4-12-22-22z"}
          fill="#e3263a"
        />
      )}
      {body && (
        <>
          {look.animal === "🐢" && <ellipse cx="60" cy="122" rx="37" ry="32" fill="#7a5230" />}
          <ellipse cx="46" cy="154" rx="13" ry="7" fill={s.dark} />
          <ellipse cx="74" cy="154" rx="13" ry="7" fill={s.dark} />
          <g className="avatar-arm-l">
            <ellipse cx="30" cy="117" rx="8" ry="17" transform="rotate(28 30 117)" fill={s.dark} />
          </g>
          <g className="avatar-arm-r">
            <ellipse cx="90" cy="117" rx="8" ry="17" transform="rotate(-28 90 117)" fill={s.dark} />
          </g>
          <ellipse cx="60" cy="124" rx="29" ry="31" fill={s.fur} />
          <ellipse cx="60" cy="129" rx="18" ry="21" fill={s.light} />
        </>
      )}
      {s.behind}
      <ellipse cx="60" cy="64" rx="39" ry="34" fill={s.fur} stroke={INK} strokeOpacity=".1" strokeWidth="1.5" />
      {s.face}
      {s.top}
      {pair(<ellipse cx="33" cy="75" rx="6" ry="4" fill={s.cheeks ?? "#ff8fa3"} fillOpacity=".55" />)}
      <Eyes mood={mood} x={eyeX} y={eyeY} light={look.animal === "🐼"} />
      {s.beak ? (
        <>
          {mood === "happy" && <path d="M53 78h14l-7 14z" fill="#8c1f3f" />}
          <path d={`M50 74q10 -9 20 0l-10 ${mood === "happy" ? 8 : 12}z`} fill={s.beak} />
        </>
      ) : (
        <>
          {s.bigNose ? (
            <ellipse cx="60" cy="69" rx="8" ry="11" fill={INK} />
          ) : (
            s.nose !== "none" && <path d="M54 69q6-3.500 12 0-1 6-6 7-5-1-6-7z" fill={s.nose ?? INK} />
          )}
          <Mouth mood={mood} y={s.bigNose ? 83 : 80} />
        </>
      )}
      <g transform="translate(60 98)">
        <Neck code={look.neck} />
      </g>
      <g transform={`translate(60 ${eyeY})`}>
        <Glasses code={look.glasses} x={eyeX} />
      </g>
      <g transform={`translate(60 ${s.hatY ?? 37})`}>
        <Hat code={look.hat} />
      </g>
    </svg>
  );
}
