/**
 * The look of the characters. Every head is drawn around the same
 * anchors (eyes, chin, top of the head) so that any outfit fits any animal.
 *
 * Coordinates: the head is about 84 wide around (60, 62), the body stands
 * below it down to y = 160. `paint` turns a gradient name into a fill.
 */
export type Paint = (gradient: "fur" | "light" | "limb" | "ear" | "extra") => string;

export interface Species {
  /** Gradient from the top of the head to the chin. */
  fur: [string, string];
  /** Belly, muzzle and face plate. */
  light: [string, string];
  /** Hands and feet. */
  limb: [string, string];
  /** Inside of the ears. */
  ear: [string, string];
  /** One more gradient, for what makes this animal special. */
  extra?: [string, string];
  /** Outline colour. */
  line: string;
  /** Glow at the bottom of the eyes. */
  iris: string;
  cheek?: string;
  head: string;
  eye?: { x: number; y: number };
  /** Eyes on white eyeballs (frog, owl), or a white rim on dark patches. */
  eyeball?: "ball" | "rim";
  hatY?: number;
  nose?: "small" | "pink" | "big" | "none";
  beak?: boolean;
  mouth?: "muzzle" | "wide" | "tiny";
  fang?: boolean;
  teeth?: boolean;
  lashes?: boolean;
  brows?: boolean;
  /** The body has no legs or arms of its own (octopus). */
  noLimbs?: boolean;
  /** Behind the body. */
  tail?: (p: Paint) => React.ReactNode;
  /** Over the body, under the arms. */
  belly?: (p: Paint) => React.ReactNode;
  /** Behind the head. */
  behind?: (p: Paint) => React.ReactNode;
  /** On the face, under the eyes. */
  face?: (p: Paint) => React.ReactNode;
  /** Over the face, under the hat. */
  top?: (p: Paint) => React.ReactNode;
}

type Pt = [number, number];

/** A closed outline from its right half (top centre to bottom centre), mirrored. */
function outline(start: Pt, right: [Pt, Pt, Pt][]) {
  const m = ([x, y]: Pt): Pt => [120 - x, y];
  const s = (p: Pt) => `${p[0]} ${p[1]}`;
  let d = `M${s(start)}`;
  for (const [a, b, c] of right) d += `C${s(a)} ${s(b)} ${s(c)}`;
  for (let i = right.length - 1; i >= 0; i--) {
    const [a, b] = right[i];
    d += `C${s(m(b))} ${s(m(a))} ${s(m(i ? right[i - 1][2] : start))}`;
  }
  return `${d}Z`;
}

const ROUND = outline([60, 25], [[[86, 25], [103, 42], [103, 65]], [[103, 88], [84, 100], [60, 100]]]);
const CHUBBY = outline([60, 26], [[[84, 26], [98, 38], [101, 58]], [[107, 84], [88, 101], [60, 101]]]);
const EGG = outline([60, 27], [[[83, 27], [99, 43], [101, 65]], [[103, 89], [82, 100], [60, 100]]]);
const FOX = outline([60, 27], [[[80, 26], [94, 35], [99, 53]], [[101, 62], [106, 69], [113, 74]], [[105, 77], [101, 80], [98, 84]], [[89, 96], [73, 102], [60, 102]]]);
const CAT = outline([60, 27], [[[82, 26], [97, 37], [101, 56]], [[102, 63], [105, 68], [110, 71]], [[106, 74], [105, 76], [104, 79]], [[106, 81], [106, 82], [107, 84]], [[96, 97], [78, 101], [60, 101]]]);
const FROG = outline([60, 33], [[[84, 32], [104, 46], [106, 68]], [[107, 90], [86, 100], [60, 100]]]);
const OWL = outline([60, 31], [[[74, 31], [86, 23], [99, 9]], [[104, 26], [106, 44], [104, 65]], [[102, 88], [84, 100], [60, 100]]]);
const BULB = outline([60, 20], [[[90, 20], [106, 40], [105, 64]], [[104, 86], [88, 97], [60, 97]]]);

const BOX = outline([60, 25], [[[72, 25], [80, 25], [88, 26]], [[99, 27], [103, 32], [103, 43]], [[104, 57], [104, 70], [103, 83]], [[102, 95], [97, 99], [87, 100]], [[78, 101], [69, 101], [60, 101]]]);
const ALIEN = outline([60, 20], [[[88, 20], [109, 36], [107, 60]], [[105, 82], [82, 101], [60, 102]]]);

export const BODY = outline([60, 88], [[[79, 88], [85, 106], [88, 124]], [[91, 146], [80, 156], [60, 156]]]);

/** Draws something on the left and its mirror image on the right. */
export const pair = (node: React.ReactNode) => (
  <>
    {node}
    <g transform="translate(120 0) scale(-1 1)">{node}</g>
  </>
);

const stroke = (color: string, width = 2.6) => ({ stroke: color, strokeWidth: width, strokeLinejoin: "round" as const, strokeLinecap: "round" as const });

const roundEars = (line: string, x = 28, y = 34, r = 15) => (p: Paint) =>
  pair(
    <>
      <circle cx={x} cy={y} r={r} fill={p("fur")} {...stroke(line)} />
      <circle cx={x + 1} cy={y + 1.5} r={r * 0.58} fill={p("ear")} />
    </>,
  );

const pointedEars = (line: string, p: Paint, tip?: string) =>
  pair(
    <>
      <path d="M23 54C14 36 13 17 19 8c2-4 6-4 10-1 11 7 22 17 28 27z" fill={p("fur")} {...stroke(line)} />
      <path d="M27 44c-5-11-6-21-4-28 8 5 16 12 21 20z" fill={p("ear")} />
      {tip && <path d="M16.500 20c0-5 1-9 2.500-12 2-4 6-4 10-1 4 2.500 7 5 11 8-9-.5-17 1-23.500 5z" fill={tip} />}
    </>,
  );

/** A fluffy rim: circles on an ellipse around the head, outlined as one shape. */
const fluff = (n: number, rx: number, ry: number, r: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + 0.2;
    return { cx: Math.round((60 + Math.cos(a) * rx) * 10) / 10, cy: Math.round((62 + Math.sin(a) * ry) * 10) / 10, r };
  });
const MANE_OUT = fluff(15, 44, 41, 14);
const MANE_IN = fluff(13, 38, 35, 11);

/** A closed ring of spikes around the head, `depth` long. */
const spikes = (n: number, rx: number, ry: number, depth: number) =>
  `M${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 ? 0 : depth;
    return `${(60 + Math.cos(a) * (rx + d)).toFixed(1)} ${(60 + Math.sin(a) * (ry + d)).toFixed(1)}`;
  }).join("L")}Z`;
const SPIKES_OUT = spikes(19, 44, 41, 13);
const SPIKES_IN = spikes(17, 38, 36, 10);

const bellyPatch = (p: Paint) => <ellipse cx="60" cy="131" rx="18" ry="21" fill={p("light")} />;
const muzzle = (p: Paint, rx = 19, ry = 13) => <ellipse cx="60" cy="84" rx={rx} ry={ry} fill={p("light")} />;

export const SPECIES: Record<string, Species> = {
  "🦊": {
    fur: ["#ffab57", "#f4702a"],
    light: ["#ffffff", "#ffe7d0"],
    limb: ["#6b3420", "#4a2114"],
    ear: ["#5a2a1a", "#8a4a30"],
    line: "#a8430f",
    iris: "#c96a1a",
    head: FOX,
    fang: true,
    behind: (p) => pointedEars("#a8430f", p, "#4a2114"),
    face: (p) => (
      <>
        <path d="M7 74c12-8 27-8 37-2 8 4.500 13 9 16 9s8-4.500 16-9c10-6 25-6 37 2-8 3-12 6-15 10-9 12-25 18-38 18s-29-6-38-18c-3-4-7-7-15-10z" fill={p("light")} />
        <path d="M55 28c1 5 2 8 5 11 3-3 4-6 5-11" fill="#ffc78a" opacity=".8" />
      </>
    ),
    tail: (p) => (
      <>
        <path d="M78 146c26 6 42-10 40-32-1-13-9-22-17-25-2 10-1 14-4 22-4 11-13 18-23 21z" fill={p("fur")} {...stroke("#a8430f")} />
        <path d="M117 108c-2-10-9-16-16-19-2 10-1 14-3.500 20 5-3 8-1 10 2 3-3 6-4 9.500-3z" fill="#fff6ea" />
      </>
    ),
    belly: (p) => <path d="M42 100c10 8 26 8 36 0 4 16 4 34-4 44-8 8-20 8-28 0-8-10-8-28-4-44z" fill={p("light")} />,
  },
  "🐼": {
    fur: ["#ffffff", "#dfe3f4"],
    light: ["#ffffff", "#eef0fa"],
    limb: ["#4a4468", "#262139"],
    ear: ["#6d658f", "#4a4468"],
    line: "#4a4468",
    iris: "#7c73b8",
    head: CHUBBY,
    eyeball: "rim",
    behind: () =>
      pair(
        <>
          <circle cx="27" cy="33" r="15.500" fill="#312b49" {...stroke("#1d1930")} />
          <circle cx="28" cy="35" r="8" fill="#575079" />
        </>,
      ),
    face: () => pair(<path d="M50 54c4 8 1 18-6 22-8 5-18 2-19-7-1-8 6-18 13-20 5-1.500 9 0 12 5z" fill="#312b49" />),
    belly: () => <path d="M36 102c14 9 34 9 48 0 3 6 4 11 4.500 17-16 8-41 8-57 0 .5-6 1.500-11 4.500-17z" fill="#312b49" />,
  },
  "🐯": {
    fur: ["#ffc455", "#f58f1d"],
    light: ["#ffffff", "#ffeccd"],
    limb: ["#ffab38", "#e07a12"],
    ear: ["#fff3df", "#ffc9a0"],
    line: "#9a4d0a",
    iris: "#4f9d3a",
    head: CHUBBY,
    fang: true,
    behind: (p) => (
      <>
        {roundEars("#9a4d0a")(p)}
        {pair(<path d="M14 30c1-7 6-11 13-11.500" fill="none" {...stroke("#4a240c", 4)} />)}
      </>
    ),
    face: (p) => (
      <>
        <path d="M56.500 26.500h7L60 43zM45 28.500l6.500-1.500 1 12zM75 28.500L68.500 27l-1 12z" fill="#4a240c" />
        {pair(<path d="M17.500 60c6 0 9 2 12 5-5 1-9 1-12.500-.5zM18.500 74c5-1 8-.5 11 1.500-3 2-6 3-9.500 2.800z" fill="#4a240c" />)}
        {muzzle(p, 21, 14)}
        {pair(<ellipse cx="43" cy="51" rx="6" ry="4" fill="#fff" opacity=".75" />)}
      </>
    ),
    tail: (p) => (
      <>
        <path d="M82 142c18 4 30-6 28-20-1-8-8-14-4-24" fill="none" {...stroke("#9a4d0a", 13)} />
        <path d="M82 142c18 4 30-6 28-20-1-8-8-14-4-24" fill="none" stroke={p("limb")} strokeWidth="8.500" strokeLinecap="round" />
        <path d="M105 100l5 1M103 110l8-1M106 124l9-1M98 136l5 7" {...stroke("#4a240c", 4)} />
      </>
    ),
    belly: (p) => (
      <>
        {bellyPatch(p)}
        {pair(<path d="M33.500 118c4 0 6 1 8 3-3 1.500-6 2-9 1.500zM32 133c4-1 6.500 0 8.500 2-3 2-5.500 2.500-8 2.500z" fill="#4a240c" />)}
      </>
    ),
  },
  "🦁": {
    fur: ["#ffd877", "#f5ab35"],
    light: ["#fff9ea", "#ffe6b8"],
    limb: ["#ffcb62", "#e8982a"],
    ear: ["#e58f35", "#c56a22"],
    extra: ["#e07a2f", "#8f3a14"],
    line: "#93480f",
    iris: "#b5701a",
    head: CHUBBY,
    behind: (p) => (
      <>
        {MANE_OUT.map((c) => <circle key={c.cx + c.cy} {...c} {...stroke("#6b260c", 5)} />)}
        {MANE_OUT.map((c) => <circle key={c.cx + c.cy} {...c} fill="#a8481a" />)}
        {MANE_IN.map((c) => <circle key={c.cx + c.cy} {...c} fill={p("extra")} />)}
        {roundEars("#93480f", 29, 33, 11)(p)}
      </>
    ),
    face: (p) => muzzle(p, 20, 14),
    top: (p) => <path d="M42 28c4-10 12-14 18-9 6-5 14-1 18 9-6-2-9 0-11 6-3-4-5-5-7-5s-4 1-7 5c-2-6-5-8-11-6z" fill={p("extra")} {...stroke("#7a300f", 2)} />,
    tail: (p) => (
      <>
        <path d="M82 144c18 4 28-8 25-24" fill="none" {...stroke("#93480f", 9)} />
        <path d="M82 144c18 4 28-8 25-24" fill="none" stroke="#f5b443" strokeWidth="5" strokeLinecap="round" />
        <path d="M107 124c-9-5-10-17-1-27 11 7 13 20 1 27z" fill={p("extra")} {...stroke("#7a300f", 2.2)} />
      </>
    ),
    belly: bellyPatch,
  },
  "🐸": {
    fur: ["#a5e65a", "#4fb53c"],
    light: ["#f6ffdc", "#d3f3a4"],
    limb: ["#7ed24a", "#3d9a34"],
    ear: ["#fff", "#fff"],
    line: "#2b7427",
    iris: "#3f9a3a",
    cheek: "#ff8fa8",
    head: FROG,
    eye: { x: 20, y: 41 },
    eyeball: "ball",
    hatY: 25,
    nose: "none",
    mouth: "wide",
    behind: (p) => pair(<circle cx="40" cy="40" r="17" fill={p("fur")} {...stroke("#2b7427")} />),
    face: (p) => (
      <>
        <path d="M27 78c8 7 20 10 33 10s25-3 33-10c0 15-16 21-33 21S27 93 27 78z" fill={p("light")} />
        <path d="M56 70h.1M64 70h.1" {...stroke("#2b7427", 3)} />
        {pair(<path d="M27 58c2-3 4-4 7-4M24 64h.1" {...stroke("#d6ff9a", 3)} opacity=".7" fill="none" />)}
      </>
    ),
    top: (p) => pair(<path d="M24 46a17 17 0 0 1 33-6 17 17 0 0 1-1 8c-8-2-22-2-32-2z" fill={p("fur")} />),
    belly: (p) => <ellipse cx="60" cy="128" rx="21" ry="25" fill={p("light")} />,
  },
  "🐵": {
    fur: ["#b8743f", "#83471f"],
    light: ["#ffeacb", "#ffcf9c"],
    limb: ["#ffdcb0", "#f0b57c"],
    ear: ["#ffdcb0", "#f0a878"],
    line: "#5a2c10",
    iris: "#8a4a20",
    head: ROUND,
    nose: "none",
    behind: (p) =>
      pair(
        <>
          <circle cx="17" cy="64" r="15" fill={p("fur")} {...stroke("#5a2c10")} />
          <circle cx="17.500" cy="64.500" r="8.500" fill={p("ear")} />
        </>,
      ),
    face: (p) => (
      <>
        <path d="M60 47c-8-9-32-7-33 12 0 7 4 10 3 17-1 14 12 23 30 23s31-9 30-23c-1-7 3-10 3-17-1-19-25-21-33-12z" fill={p("light")} />
        <path d="M56 76h.1M64 76h.1" {...stroke("#8a5230", 3.2)} />
      </>
    ),
    top: (p) => <path d="M49 29c0-8 5-12 8-16 1 4 2 5 4 7 1-3 2-4 5-6 2 6 4 9 4 15-7-3-14-3-21 0z" fill={p("fur")} {...stroke("#5a2c10", 2.2)} />,
    tail: () => (
      <>
        <path d="M82 146c22 4 34-12 28-28-4-10-18-8-17 2 1 6 8 7 10 2" fill="none" {...stroke("#5a2c10", 9.5)} />
        <path d="M82 146c22 4 34-12 28-28-4-10-18-8-17 2 1 6 8 7 10 2" fill="none" stroke="#9a5a2e" strokeWidth="5.200" strokeLinecap="round" />
      </>
    ),
    belly: bellyPatch,
  },
  "🐨": {
    fur: ["#c3cfe2", "#8796b3"],
    light: ["#ffffff", "#e3e9f5"],
    limb: ["#a3b0c9", "#74829f"],
    ear: ["#ffe3ea", "#f5b5c6"],
    line: "#56627f",
    iris: "#6b5a8a",
    head: CHUBBY,
    nose: "big",
    behind: (p) =>
      pair(
        <>
          <path d="M42 26c-8-14-28-14-35-2-9 2-11 13-5 19-3 8 4 16 12 14 8 7 22 4 26-6z" fill={p("fur")} {...stroke("#56627f")} />
          <path d="M33 29c-6-7-17-6-20 1-6 2-6 9-2 12-1 6 4 9 9 7 6 3 13 0 14-6z" fill={p("ear")} />
        </>,
      ),
    face: () => <path d="M44 93c9 5 23 5 32 0-4 5-10 7-16 7s-12-2-16-7z" fill="#fff" opacity=".7" />,
    top: () => <path d="M53 27c1-6 4-8 7-10 0 4 2 5 6 10" fill="#dfe7f3" {...stroke("#8796b3", 1.6)} />,
    belly: (p) => <path d="M44 106c10 6 22 6 32 0 5 12 5 28-2 38-8 8-20 8-28 0-7-10-7-26-2-38z" fill={p("light")} />,
  },
  "🐰": {
    fur: ["#ffffff", "#f3dbe6"],
    light: ["#ffffff", "#fff0f5"],
    limb: ["#ffffff", "#f0d0de"],
    ear: ["#ffc2d4", "#ff8fb0"],
    line: "#b5738f",
    iris: "#d1487e",
    head: EGG,
    nose: "pink",
    teeth: true,
    lashes: true,
    behind: (p) => (
      <>
        <path d="M30 42C18 22 16-8 27-18c9-7 21 8 24 52z" fill={p("fur")} {...stroke("#b5738f")} />
        <path d="M33 31C25 15 23-5 29-11c6-3 13 12 15 41z" fill={p("ear")} />
        {/* The right ear flops over */}
        <path d="M69 34c0-30 8-48 18-50 13-2 25 14 26 30 1 7-7 9-11 3-5-8-9-10-12-8-4 3-2 15 0 33z" fill={p("fur")} {...stroke("#b5738f")} />
        <path d="M75 30c0-20 5-34 12-37 4-1 9 2 13 7-8-2-13 0-15 5-2 6-2 14-1 25z" fill={p("ear")} />
      </>
    ),
    tail: (p) => <circle cx="93" cy="141" r="12" fill={p("fur")} {...stroke("#b5738f")} />,
    belly: bellyPatch,
  },
  "🐻": {
    fur: ["#d08b4f", "#985526"],
    light: ["#fff0d8", "#f3cf9f"],
    limb: ["#b8743d", "#7d4319"],
    ear: ["#f6c592", "#dc9a62"],
    line: "#5f3010",
    iris: "#7a4416",
    head: CHUBBY,
    behind: roundEars("#5f3010"),
    face: (p) => muzzle(p, 21, 15),
    top: () => <path d="M52 28c1-6 4-9 6-11 1 3 2 4 4 5 1-2 2-3 4-4 1 4 2 6 2 10" fill="#d08b4f" {...stroke("#5f3010", 2.2)} />,
    tail: (p) => <circle cx="90" cy="143" r="8.500" fill={p("limb")} {...stroke("#5f3010")} />,
    belly: bellyPatch,
  },
  "🐶": {
    fur: ["#ffe9c4", "#eebb79"],
    light: ["#ffffff", "#fff0da"],
    limb: ["#fff6e6", "#eec28a"],
    ear: ["#a9683a", "#7a4320"],
    line: "#7a4a22",
    iris: "#7a4416",
    head: EGG,
    mouth: "muzzle",
    face: (p) => (
      <>
        <path d="M66 45c9-9 29-4 31 12 2 14-8 23-18 20-12-3-20-24-13-32z" fill="#c98a50" opacity=".85" />
        <path d="M60 27c-5 8-6 20-5 34 1 5 9 5 10 0 1-14 0-26-5-34z" fill="#fff" opacity=".85" />
        {muzzle(p, 21, 14)}
      </>
    ),
    top: (p) =>
      pair(
        <path d="M38 31C28 22 13 26 8 42c-5 15-5 32 2 38 8 6 17-2 18-14 1-10 3-21 10-35z" fill={p("ear")} {...stroke("#5a2e12")} />,
      ),
    tail: (p) => <path d="M82 144c16 0 28-14 26-32-1-6-9-6-10 0-2 10-8 16-20 18z" fill={p("fur")} {...stroke("#7a4a22")} />,
    belly: bellyPatch,
  },
  "🐱": {
    fur: ["#ffd38a", "#f59a3c"],
    light: ["#ffffff", "#fff0d9"],
    limb: ["#ffffff", "#ffe3c0"],
    ear: ["#ffc2c9", "#ff929f"],
    line: "#a85812",
    iris: "#2f9a6a",
    head: CAT,
    nose: "pink",
    lashes: true,
    fang: true,
    behind: (p) => pointedEars("#a85812", p),
    face: (p) => (
      <>
        <path d="M56.500 27.500h7L60 45zM45 29.500l6-1.500 1 12zM75 29.500L69 28l-1 12z" fill="#d96f17" />
        {pair(<path d="M18 62c5 0 8 1 10 4-4 .8-7 .5-10-.5z" fill="#d96f17" />)}
        {muzzle(p, 18, 13)}
        {pair(<path d="M33 82l-21-2M34 88l-19 5" fill="none" stroke="#8a4a12" strokeWidth="1.8" strokeLinecap="round" opacity=".75" />)}
      </>
    ),
    tail: (p) => (
      <>
        <path d="M82 146c24 4 32-12 27-26-4-10-3-16 5-18" fill="none" {...stroke("#a85812", 13)} />
        <path d="M82 146c24 4 32-12 27-26-4-10-3-16 5-18" fill="none" stroke={p("fur")} strokeWidth="8.500" strokeLinecap="round" />
        <path d="M104 121l8-3M106 133l7 3" {...stroke("#d96f17", 4)} />
      </>
    ),
    belly: bellyPatch,
  },
  "🦄": {
    fur: ["#ffffff", "#ecdcff"],
    light: ["#ffe9f5", "#ffc8e4"],
    limb: ["#d8b4ff", "#a06cf0"],
    ear: ["#ffc8e4", "#ff9ccb"],
    extra: ["#ffe680", "#f5a700"],
    line: "#8a5fc4",
    iris: "#a24be0",
    head: EGG,
    nose: "none",
    mouth: "tiny",
    lashes: true,
    behind: (p) => (
      <>
        {/* Flowing mane */}
        <path d="M66 18c30-6 54 14 52 44-1 20-12 22-8 40-16 2-28-8-28-22z" fill="#ff8ccb" {...stroke("#c24f97")} />
        <path d="M78 22c20 4 32 20 29 40-2 14-8 20-5 34-12-2-18-12-18-24z" fill="#b98aff" />
        <path d="M84 28c12 6 18 18 15 33-2 10-6 15-5 25-8-5-10-14-9-24z" fill="#7fd4ff" />
        {pointedEars("#8a5fc4", p)}
      </>
    ),
    face: (p) => (
      <>
        <ellipse cx="60" cy="86" rx="24" ry="13.500" fill={p("light")} />
        <path d="M52 81h.1M68 81h.1" {...stroke("#d96fa8", 3.2)} />
      </>
    ),
    top: (p) => (
      <>
        <path d="M60-16c3 14 6 28 9 44q-9 5-18 0c3-16 6-30 9-44z" fill={p("extra")} {...stroke("#b87400", 2.2)} />
        <path d="M56.500 2l7-3M54.500 12l11-5M52.500 22l15-7" {...stroke("#b87400", 2)} />
        <path d="M60 24c-8-6-22-3-26 10-2 7-8 9-12 8 4 8 18 9 24 0 5 3 12-2 14-18z" fill="#ff8ccb" {...stroke("#c24f97", 2.2)} />
        <path d="M60 25c-7-2-15 3-17 11 6 2 14 0 17-11z" fill="#ffc1e3" />
        <path d="M60 24c6-5 18-3 22 7-6 6-18 5-22-7z" fill="#b98aff" {...stroke("#7e4fcf", 2.2)} />
      </>
    ),
    tail: () => (
      <>
        <path d="M80 140c20 10 38 0 38-18 0-8-4-12-3-22-14 4-20 14-19 24 0 8-8 10-16 8z" fill="#ff8ccb" {...stroke("#c24f97")} />
        <path d="M92 142c12 2 20-6 20-18 0-6-2-9-2-15-8 6-10 12-8 20 1 6-4 11-10 13z" fill="#b98aff" />
      </>
    ),
    belly: bellyPatch,
  },
  "🐙": {
    fur: ["#ff9fc6", "#ee4f92"],
    light: ["#ffd9e8", "#ffb3d0"],
    limb: ["#ff85b4", "#d63c7f"],
    ear: ["#fff", "#fff"],
    line: "#a32260",
    iris: "#8a2be2",
    cheek: "#ff3d7f",
    head: BULB,
    nose: "none",
    mouth: "tiny",
    noLimbs: true,
    face: () => (
      <>
        {pair(<path d="M27 47a5 5 0 1 0 .1 0zM37 36a3.500 3.500 0 1 0 .1 0z" fill="#ffd0e2" opacity=".85" />)}
        <circle cx="60" cy="31" r="3" fill="#ffd0e2" opacity=".85" />
      </>
    ),
    belly: (p) => (
      <>
        {pair(
          <>
            <path d="M38 98c-6 18-26 18-30 34-2 10 8 14 12 7 3-6 8-4 14-8 12-6 18-18 18-30z" fill={p("limb")} {...stroke("#a32260")} />
            <path d="M46 98c-2 22-18 28-18 46 0 12 14 14 16 4 1-8 14-14 16-30V98z" fill={p("fur")} {...stroke("#a32260")} />
            <path d="M34 144h.1M37 134h.1M43 126h.1M14 134h.1M22 127h.1" {...stroke("#ffd9e8", 4.5)} />
          </>,
        )}
        <path d="M44 96c0 20 6 24 6 44 0 16 20 16 20 0 0-20 6-24 6-44z" fill={p("fur")} {...stroke("#a32260")} />
        <path d="M60 145h.1M60 135h.1M60 125h.1" {...stroke("#ffd9e8", 5)} />
      </>
    ),
  },
  "🐢": {
    fur: ["#b5e58a", "#67b95b"],
    light: ["#fff6cf", "#f5dc94"],
    limb: ["#94d276", "#4f9f4c"],
    ear: ["#fff", "#fff"],
    extra: ["#c98f52", "#7d4d22"],
    line: "#35743a",
    iris: "#2f7d4a",
    cheek: "#ff9a8a",
    head: EGG,
    nose: "none",
    mouth: "wide",
    tail: (p) => (
      <>
        <path d="M60 84c34 0 47 20 47 42 0 20-20 30-47 30s-47-10-47-30c0-22 13-42 47-42z" fill={p("extra")} {...stroke("#54300f")} />
        <path d="M19 112l12 7M14 130l14-1M24 147l9-9M101 112l-12 7M106 130l-14-1M96 147l-9-9" {...stroke("#54300f", 2.6)} />
      </>
    ),
    face: () => (
      <>
        <path d="M56 78h.1M64 78h.1" {...stroke("#35743a", 3)} />
        {pair(<path d="M36 35a4.500 4.500 0 1 0 .1 0zM28 45a3 3 0 1 0 .1 0z" fill="#4f9f4c" opacity=".55" />)}
        <path d="M60 30a4 4 0 1 0 .1 0z" fill="#4f9f4c" opacity=".55" />
      </>
    ),
    belly: (p) => (
      <>
        <path d="M42 100h36c8 14 8 32 0 46-10 8-26 8-36 0-8-14-8-32 0-46z" fill={p("light")} />
        <path d="M60 100v51M37 118h46M38 134h44" {...stroke("#d9b45f", 2)} />
      </>
    ),
  },
  "🦉": {
    fur: ["#b98a5c", "#7c5230"],
    light: ["#fff3dc", "#f0d3a4"],
    limb: ["#94653c", "#5f3b1e"],
    ear: ["#fff", "#fff"],
    line: "#4a2b12",
    iris: "#f09a00",
    head: OWL,
    eyeball: "ball",
    beak: true,
    face: (p) => (
      <>
        <path d="M60 50c-8-12-38-10-38 14 0 20 18 32 38 32s38-12 38-32c0-24-30-26-38-14z" fill={p("light")} />
        <path d="M60 50c-3-8-10-13-20-17 8-1 15 1 20 6 5-5 12-7 20-6-10 4-17 9-20 17z" fill="#5f3b1e" />
      </>
    ),
    belly: (p) => (
      <>
        <path d="M42 102c11 6 25 6 36 0 5 14 5 32-3 43-9 8-21 8-30 0-8-11-8-29-3-43z" fill={p("light")} />
        <path d="M47 118q4 5 8 0M65 118q4 5 8 0M56 127q4 5 8 0M47 136q4 5 8 0M65 136q4 5 8 0" fill="none" {...stroke("#c08a4e", 2.4)} />
      </>
    ),
  },
  "🐧": {
    fur: ["#54679f", "#26305a"],
    light: ["#ffffff", "#e2ebfb"],
    limb: ["#44558a", "#212a50"],
    ear: ["#fff", "#fff"],
    line: "#171e3d",
    iris: "#3f6fd8",
    cheek: "#ff9db5",
    head: ROUND,
    beak: true,
    face: (p) => <path d="M60 49c-7-13-35-9-35 17 0 21 17 32 35 32s35-11 35-32c0-26-28-30-35-17z" fill={p("light")} />,
    top: () => <path d="M52 27c0-7 4-10 6-14 1 4 2 5 4 6 1-2 3-3 5-4 1 5 2 8 1 12" fill="#54679f" {...stroke("#171e3d", 2.2)} />,
    tail: () => <path d="M78 150c8 1 14-2 18-7-3-5-10-7-16-5z" fill="#26305a" {...stroke("#171e3d")} />,
    belly: (p) => <path d="M42 100c11 7 25 7 36 0 6 15 6 34-2 45-9 9-23 9-32 0-8-11-8-30-2-45z" fill={p("light")} />,
  },
  "🐲": {
    fur: ["#ff8a6e", "#d8284c"],
    light: ["#fff3c4", "#ffcf6b"],
    limb: ["#f2574f", "#ab1b3e"],
    ear: ["#ffd98a", "#f5a03a"],
    extra: ["#fff0a8", "#f0a020"],
    line: "#7d0f2c",
    iris: "#e08a00",
    head: EGG,
    nose: "none",
    mouth: "wide",
    fang: true,
    behind: (p) =>
      pair(
        <>
          {/* Ear fin, then a curved horn */}
          <path d="M24 60C10 58 2 48-1 36c8 1 12 3 16 6 0-6 1-10 3-14 8 6 14 14 16 24z" fill={p("ear")} {...stroke("#7d0f2c")} />
          <path d="M34 36C24 26 20 12 26-3c3 10 9 18 24 28z" fill={p("extra")} {...stroke("#8a5200")} />
          <path d="M26 14l8-3M30 24l9-5" {...stroke("#8a5200", 1.8)} opacity=".6" />
        </>,
      ),
    face: (p) => (
      <>
        <path d="M60 26l7 9-7 9-7-9zM60 43l5 7-5 7-5-7z" fill={p("extra")} {...stroke("#8a5200", 1.4)} />
        <ellipse cx="60" cy="84" rx="27" ry="14.500" fill={p("light")} />
        {pair(<path d="M51 74c-3-1-5 0-6 3" fill="none" {...stroke("#7d0f2c", 3)} />)}
        {pair(<path d="M22 70c4-1 6 0 8 2M23 60c3-1 5 0 6 1" fill="none" {...stroke("#a81c40", 2.400)} opacity=".6" />)}
      </>
    ),
    tail: (p) => (
      <>
        {pair(
          <>
            <path d="M38 112C22 92 6 84-14 82c5 7 6 12 5 18 6-1 10 1 13 5 1 5 0 9-2 13 7-2 12 0 16 5 6-6 13-8 20-11z" fill={p("ear")} {...stroke("#7d0f2c")} />
            <path d="M34 110C20 98 6 90-9 86M34 112C24 106 14 104 5 105" fill="none" {...stroke("#a85a10", 2)} opacity=".7" />
          </>,
        )}
        <path d="M80 148c18 6 32-2 33-15" fill="none" {...stroke("#7d0f2c", 12)} />
        <path d="M80 148c18 6 32-2 33-15" fill="none" stroke={p("limb")} strokeWidth="7.500" strokeLinecap="round" />
        <path d="M113 137l-12-7 14-17 9 20z" fill={p("extra")} {...stroke("#8a5200", 2.200)} />
      </>
    ),
    belly: (p) => (
      <>
        <path d="M43 101c10 7 24 7 34 0 6 14 6 32-1 45-9 8-23 8-32 0-7-13-7-31-1-45z" fill={p("light")} />
        <path d="M41 116q19 7 38 0M40 129q20 7 40 0M43 142q17 6 34 0" fill="none" {...stroke("#d88f25", 2)} />
      </>
    ),
  },
  "🦖": {
    fur: ["#7be0cf", "#1f979c"],
    light: ["#fffbe6", "#d9f5d2"],
    limb: ["#4fc5bb", "#17757e"],
    ear: ["#fff", "#fff"],
    extra: ["#ffc069", "#f2701d"],
    line: "#0e5560",
    iris: "#e0761c",
    cheek: "#ff8f6b",
    head: CHUBBY,
    nose: "none",
    mouth: "wide",
    teeth: true,
    behind: (p) => <path d="M22 50L8 40l16-6-6-17 18 5 1-18 14 12 9-17 9 17L83 4l1 18 18-5-6 17 16 6-14 10z" fill={p("extra")} {...stroke("#94400c")} />,
    face: (p) => (
      <>
        <path d="M24 78c9-7 22-9 36-9s27 2 36 9c0 15-17 22-36 22s-36-7-36-22z" fill={p("light")} />
        <path d="M54 73h.1M66 73h.1" {...stroke("#0e5560", 3.4)} />
        {pair(<path d="M30 42a5 4 0 1 0 .1 0zM42 33a3.500 3 0 1 0 .1 0zM23 53a3 2.600 0 1 0 .1 0z" fill="#127a84" opacity=".45" />)}
        <path d="M46 83.500l3 5 3.500-3.500zM55 86l3 5 3.500-4.800zM64 86.300l3 4.500 3.500-5.500z" fill="#fff" {...stroke("#b9cdb5", 0.8)} />
      </>
    ),
    tail: (p) => (
      <>
        <path d="M74 152c26 6 46-6 50-32-10 12-22 14-34 6z" fill={p("fur")} {...stroke("#0e5560")} />
        <path d="M100 127l5-10 5 8M110 123l7-9 2 9" fill={p("extra")} {...stroke("#94400c", 2)} />
      </>
    ),
    belly: (p) => (
      <>
        <ellipse cx="60" cy="129" rx="20" ry="24" fill={p("light")} />
        <path d="M43 121q17 6 34 0M42 133q18 6 36 0" fill="none" {...stroke("#9fd0b4", 2)} />
      </>
    ),
  },
  "🤖": {
    fur: ["#eef3ff", "#a3b4de"],
    light: ["#c9fbff", "#6fdcf2"],
    limb: ["#8c9dcb", "#55659a"],
    ear: ["#ffd65c", "#f59a1d"],
    extra: ["#ff8a7a", "#e0304f"],
    line: "#3d4a78",
    iris: "#00a8c9",
    cheek: "#ff7fb0",
    head: BOX,
    nose: "none",
    mouth: "tiny",
    behind: (p) => (
      <>
        <path d="M60 28V6" {...stroke("#3d4a78", 7)} />
        <path d="M60 28V6" {...stroke("#a3b4de", 3)} />
        <circle className="avatar-lamp" cx="60" cy="1" r="8" fill={p("extra")} {...stroke("#7d0f2c", 2.4)} />
        <circle cx="57" cy="-2" r="2.400" fill="#fff" opacity=".8" />
        {pair(
          <>
            <rect x="6" y="49" width="16" height="30" rx="6" fill={p("ear")} {...stroke("#8a5200")} />
            <path d="M12 57v14" {...stroke("#8a5200", 2)} opacity=".6" />
          </>,
        )}
      </>
    ),
    face: (p) => (
      <>
        <rect x="25" y="41" width="70" height="52" rx="17" fill={p("light")} {...stroke("#3d4a78", 2.4)} />
        <path d="M34 57q1-8 9-9" fill="none" {...stroke("#fff", 3.4)} opacity=".9" />
        {pair(<path d="M27 33h.1" {...stroke("#6a7aa8", 4.4)} />)}
        <path d="M47 33h26" {...stroke("#6a7aa8", 3)} opacity=".6" />
      </>
    ),
    tail: () => null,
    belly: () => (
      <>
        <rect x="42" y="108" width="36" height="32" rx="8" fill="#3d4a78" />
        <path d="M48 124h5l3-8 5 15 4-9 2 2h6" fill="none" {...stroke("#5ff2d0", 2.6)} />
        <path d="M49 134.500h.1" {...stroke("#ff5a6e", 4)} />
        <path d="M57 134.500h.1" {...stroke("#ffd23f", 4)} />
        <path d="M65 134.500h6" {...stroke("#8c9dcb", 3)} />
      </>
    ),
  },
  "👽": {
    fur: ["#d3b3ff", "#7d49e6"],
    light: ["#efe2ff", "#c9a6ff"],
    limb: ["#a878ff", "#5c2cc4"],
    ear: ["#fff", "#fff"],
    extra: ["#e6ff8a", "#8fd62e"],
    line: "#42199c",
    iris: "#5aa81a",
    cheek: "#ff5fb0",
    head: ALIEN,
    eyeball: "ball",
    nose: "none",
    mouth: "wide",
    fang: true,
    behind: (p) =>
      pair(
        <>
          <path d="M44 28C40 12 32 4 22 0" fill="none" {...stroke("#42199c", 7)} />
          <path d="M44 28C40 12 32 4 22 0" fill="none" {...stroke("#a878ff", 3)} />
          <circle className="avatar-lamp" cx="20" cy="-1" r="7.500" fill={p("extra")} {...stroke("#4d7c0f", 2.4)} />
          <circle cx="17.500" cy="-3.500" r="2.200" fill="#fff" opacity=".85" />
        </>,
      ),
    face: () => (
      <>
        {pair(<path d="M33 35a5 4 0 1 0 .1 0zM45 27a3 2.500 0 1 0 .1 0zM23 46a3 3 0 1 0 .1 0z" fill="#5c2cc4" opacity=".35" />)}
        <path d="M57 75h.1M63 75h.1" {...stroke("#42199c", 2.6)} />
      </>
    ),
    tail: (p) => (
      <>
        <path d="M82 146c16 6 28-2 28-15" fill="none" {...stroke("#42199c", 10)} />
        <path d="M82 146c16 6 28-2 28-15" fill="none" {...stroke("#9560f5", 5.4)} />
        <circle cx="110" cy="127" r="7" fill={p("extra")} {...stroke("#4d7c0f", 2.4)} />
      </>
    ),
    belly: (p) => (
      <>
        <ellipse cx="60" cy="129" rx="19" ry="22" fill={p("light")} />
        <path d="M60 116l3.800 7.900 8.700 1.100-6.400 6 1.700 8.600-7.800-4.300-7.800 4.300 1.700-8.600-6.400-6 8.700-1.100z" fill={p("extra")} {...stroke("#4d7c0f", 1.8)} />
      </>
    ),
  },
  "👻": {
    fur: ["#ffffff", "#d5dcff"],
    light: ["#ffffff", "#e8ecff"],
    limb: ["#ffffff", "#bcc7fa"],
    ear: ["#fff", "#fff"],
    line: "#6473c4",
    iris: "#5b6cf0",
    cheek: "#ff8fc4",
    head: ROUND,
    nose: "none",
    mouth: "tiny",
    noLimbs: true,
    belly: (p) => (
      <>
        <path
          d="M60 86c22 0 31 14 33 32 1 12 3 22 9 29 3 5-3 9-8 6-4-3-8-3-11 1-3 5-9 5-12 0-3-4-8-4-11 0-3 5-9 5-12 0-3-4-7-4-11-1-5 4-12 0-9-6 6-8 8-17 9-29 2-18 11-32 33-32z"
          transform="translate(-1 0)"
          fill={p("limb")}
          {...stroke("#6473c4")}
        />
        <path d="M46 112c-2 10-2 18-4 26M74 112c1 10 2 18 4 26M60 118v22" fill="none" {...stroke("#8f9cf0", 2.4)} opacity=".45" />
        <g className="avatar-arm-l">
          <path d="M38 104c-11 0-19 9-20 18 0 7 8 9 12 4 4-4 8-7 12-11 3-5 2-11-4-11z" fill={p("fur")} {...stroke("#6473c4")} />
        </g>
        <g className="avatar-arm-r">
          <path d="M82 104c11 0 19 9 20 18 0 7-8 9-12 4-4-4-8-7-12-11-3-5-2-11 4-11z" fill={p("fur")} {...stroke("#6473c4")} />
        </g>
      </>
    ),
    top: () => <path d="M54 27c-3-8 1-14 9-15-3 4-2 7 2 9 2 2 2 5 0 7" fill="#fff" {...stroke("#6473c4", 2.4)} />,
  },
  "🦈": {
    fur: ["#a3cdf0", "#3f74b5"],
    light: ["#ffffff", "#e0ecfa"],
    limb: ["#7fb0de", "#2f5d99"],
    ear: ["#fff", "#fff"],
    line: "#1f4270",
    iris: "#2b7fd8",
    cheek: "#ff8fa8",
    head: EGG,
    nose: "none",
    mouth: "wide",
    behind: (p) => (
      <>
        <path d="M40 34C42 14 54-4 78-10c-6 12-4 26 6 42z" fill={p("fur")} {...stroke("#1f4270")} />
        <path d="M54 20c3-9 7-15 13-20" fill="none" {...stroke("#d6ebff", 3.4)} opacity=".7" />
      </>
    ),
    face: (p) => (
      <>
        <path d="M19 74c12-8 26-9 41-9s29 1 41 9c-2 18-20 26-41 26s-39-8-41-26z" fill={p("light")} />
        {pair(<path d="M23 71l5 9M29.500 69.500l5 9" {...stroke("#6f98c8", 2.6)} />)}
        <path d="M55 72h.1M65 72h.1" {...stroke("#1f4270", 3)} />
        <path d="M44 82l3 6 4-3.500zM52 85l3 6 4-4.500zM60 86.500l3 5.500 4-6zM68 85.500l3 5 3.500-7z" fill="#fff" {...stroke("#8fa9c9", 1)} />
      </>
    ),
    tail: (p) => (
      <>
        <path d="M78 146c12 4 20 2 26-4-2-12 2-22 14-30 2 12 2 20-2 27 6 3 9 9 9 17-10-1-16-3-20-7-8 6-18 6-27 4z" fill={p("fur")} {...stroke("#1f4270")} />
      </>
    ),
    belly: (p) => <path d="M42 100c11 7 25 7 36 0 6 15 6 34-2 45-9 9-23 9-32 0-8-11-8-30-2-45z" fill={p("light")} />,
  },
  "🦔": {
    fur: ["#fff0d9", "#f2c48f"],
    light: ["#ffffff", "#ffe9cf"],
    limb: ["#f7cf9f", "#cf8f55"],
    ear: ["#ffc9b0", "#f09a80"],
    extra: ["#a8764a", "#5a3417"],
    line: "#5f3818",
    iris: "#7a4416",
    head: EGG,
    behind: (p) => (
      <>
        <path d={SPIKES_OUT} fill="#6b4122" {...stroke("#3d210c")} />
        <path d={SPIKES_IN} fill={p("extra")} />
        {roundEars("#5f3818", 27, 38, 10)(p)}
      </>
    ),
    face: (p) => muzzle(p, 19, 13),
    top: (p) => (
      <path d="M24 46c1-9 6-16 12-20 4-7 14-10 24-10s20 3 24 10c6 4 11 11 12 20l-10-7-2 10-10-10-5 9-9-10-9 10-5-9-10 10-2-10z" fill={p("extra")} {...stroke("#3d210c", 2.2)} />
    ),
    tail: (p) => (
      <path d="M60 92l12-4 4 9 11-1 0 11 11 3-4 10 9 6-7 9 6 9-10 4 0 10-16 0H44l-16 0 0-10-10-4 6-9-7-9 9-6-4-10 11-3 0-11 11 1 4-9z" fill={p("extra")} {...stroke("#3d210c")} />
    ),
    belly: bellyPatch,
  },
  "🐥": {
    fur: ["#fff38a", "#ffc62e"],
    light: ["#fffbe0", "#ffe99a"],
    limb: ["#ffe05c", "#f0a81a"],
    ear: ["#fff", "#fff"],
    line: "#a86a00",
    iris: "#b5651a",
    cheek: "#ff8a5c",
    head: CHUBBY,
    beak: true,
    top: (p) => <path d="M50 28C46 18 50 11 57 8c-1 5 0 8 3 10 0-7 4-12 11-13-2 5-2 8 0 11 3-2 6-2 9-1-4 3-7 7-9 13-7-2-14-2-21 0z" fill={p("fur")} {...stroke("#a86a00", 2.4)} />,
    tail: (p) => <path d="M80 150c10 3 20-2 27-13-5-1-8 0-11 2 0-4-2-7-6-9z" fill={p("limb")} {...stroke("#a86a00")} />,
    belly: (p) => (
      <>
        <ellipse cx="60" cy="130" rx="20" ry="22" fill={p("light")} />
        <path d="M49 122q4 5 8 0M63 122q4 5 8 0M56 133q4 5 8 0" fill="none" {...stroke("#eab93c", 2.4)} />
      </>
    ),
  },
};

export const FOOT_COLORS: Record<string, [string, string]> = { "🐧": ["#ffb73d", "#d97a00"], "🦉": ["#ffb73d", "#d97a00"], "🐥": ["#ff9a3d", "#e06a00"] };
