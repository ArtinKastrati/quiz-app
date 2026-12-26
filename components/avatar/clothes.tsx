import { newYear } from "@/lib/season";

const DISPLAY = "var(--font-fredoka), sans-serif";
const GOLD: [string, string] = ["#fff0a3", "#f5a700"];
const GOLD_LINE = "#a86400";

/** A top-to-bottom gradient. Ids start with the character's own id. */
const Fill = ({ id, c, flat }: { id: string; c: [string, string]; flat?: boolean }) => (
  <linearGradient id={id} x1="0" y1="0" x2={flat ? "1" : "0"} y2={flat ? "0" : "1"}>
    <stop offset="0" stopColor={c[0]} />
    <stop offset="1" stopColor={c[1]} />
  </linearGradient>
);
const line = (color: string, width = 2.2) => ({ stroke: color, strokeWidth: width, strokeLinejoin: "round" as const, strokeLinecap: "round" as const });
const STAR = "M0-9l2.700 5.700 6.300.7-4.600 4.300 1.200 6.200L0 4.800l-5.600 3.100 1.200-6.200L-9-2.600l6.300-.7z";

const FLOWERS: [number, number, string, string][] = [
  [-29, 2, "#ff8fc4", "#c73f86"],
  [29, 2, "#6fc9ff", "#1f7fc0"],
  [-16, -5, "#ffd65c", "#c98a00"],
  [16, -5, "#b58cff", "#6f3fd0"],
  [0, -8, "#ff7a5c", "#c23a1c"],
];

/** Hats: (0,0) is the middle of the brim, on top of the head. */
export function Hat({ code, id }: { code: string; id: string }) {
  const a = `${id}ha`;
  const b = `${id}hb`;
  const A = `url(#${a})`;
  const B = `url(#${b})`;
  switch (code) {
    case "1": // Santa
      return (
        <>
          <Fill id={a} c={["#ff5a64", "#c4142c"]} />
          <Fill id={b} c={["#ffffff", "#d9e3f5"]} />
          <path d="M-29 1C-28-30-8-46 14-40c17 4 27 17 29 33-5-2-9-6-13-11-2 6-3 12-2 18z" fill={A} {...line("#8f0c20")} />
          <path d="M30-18c-5-8-12-13-20-14" fill="none" {...line("#8f0c20", 2)} opacity=".6" />
          <path d="M-18-16c3-9 9-15 17-17" fill="none" {...line("#ffb3b8", 3.4)} opacity=".8" />
          <path d="M-33 4c-5-4-3-11 3-11 2-5 9-5 12-2 3-4 10-4 12 0 3-4 10-4 13 0 3-3 10-3 12 2 6 0 8 7 4 11 1 5-6 8-10 5-3 4-10 4-13 1-4 3-10 3-13 0-4 3-10 2-12-2-4 2-9 0-8-4z" transform="translate(2 0)" fill={B} {...line("#93a7cc")} />
          <circle cx="43" cy="-3" r="8.500" fill={B} {...line("#93a7cc")} />
          <circle cx="40.500" cy="-5.500" r="2.500" fill="#fff" />
        </>
      );
    case "2": // Reindeer antlers
      return (
        <>
          <Fill id={a} c={["#c98a4e", "#7a441c"]} />
          <Fill id={b} c={["#ff5a64", "#c4142c"]} />
          {[1, -1].map((s) => (
            <g key={s} transform={`scale(${s} 1)`}>
              <path d="M12 0c0-10 4-17 8-23 1-5 0-10-2-15-1-5 5-6 7-2 2 3 3 7 3 11 4-2 7-6 8-11 1-5 8-4 7 1-2 10-9 16-17 20-2 4-3 7-4 10 4 0 8-2 11-5 4-3 8 2 5 5-5 6-12 8-18 8l-1 5z" fill={A} {...line("#56290b")} />
            </g>
          ))}
          <path d="M-31 4C-20-10 20-10 31 4l-3 5C18-2-18-2-28 9z" fill={B} {...line("#8f0c20")} />
          <path d="M-9-11c8 0 9 6 9 6s1-6 9-6c2 7-3 10-9 9-6 1-11-2-9-9z" fill="#2faa5f" {...line("#14622f", 1.8)} />
          <circle cy="-4" r="4" fill="#ffd23f" {...line(GOLD_LINE, 1.6)} />
        </>
      );
    case "3": // Elf
      return (
        <>
          <Fill id={a} c={["#4fd07e", "#12803f"]} />
          <Fill id={b} c={["#ff5a64", "#c4142c"]} />
          <path d="M-30 2C-24-22-12-42 14-52c12-4 22 4 25 13-8-3-14-2-17 3 1 14 4 26 8 38z" fill={A} {...line("#0a5226")} />
          <path d="M-18-14c4-10 9-18 17-24" fill="none" {...line("#b8f5c9", 3.4)} opacity=".75" />
          <path d="M-35 7c2-8 6-13 10-14 3 4 5 5 8 5 3-4 6-6 9-6 2 4 5 6 8 6 3-2 5-5 8-6 4 1 6 3 9 6 3 0 5-1 8-5 4 1 7 6 9 14-20-8-50-8-69 0z" fill={B} {...line("#8f0c20")} />
          <circle cx="40" cy="-38" r="6.500" fill="#ffd23f" {...line(GOLD_LINE)} />
          <circle cx="38" cy="-40" r="2" fill="#fff6c9" />
        </>
      );
    case "4": // Beanie
      return (
        <>
          <Fill id={a} c={["#6fb1ff", "#2257cf"]} />
          <Fill id={b} c={["#ffffff", "#cfdcf5"]} />
          <path d="M-31 2c-2-46 64-46 62 0z" fill={A} {...line("#12307f")} />
          <path d="M-25-13l7-7 7 7 7-7 7 7 7-7 7 7 7-7 3 4" fill="none" {...line("#fff", 3.6)} />
          <path d="M-12-29q6-5 14-5" fill="none" {...line("#d4e6ff", 3)} opacity=".8" />
          <path d="M-32-8c20-7 44-7 64 0 5 3 5 12 0 14-20-5-44-5-64 0-5-2-5-11 0-14z" fill="#2a63dd" {...line("#12307f")} />
          <path d="M-24-9v12M-14-11v12M-5-12v12M5-12v12M14-11v12M24-9v12" {...line("#12307f", 1.8)} opacity=".55" />
          <path d="M0-48c4-3 9 0 8 4 5 1 5 8 1 9 0 5-6 6-9 3-3 3-9 2-9-3-4-1-4-8 1-9-1-4 4-7 8-4z" fill={B} {...line("#93a7cc")} />
        </>
      );
    case "5": // Cap
      return (
        <>
          <Fill id={a} c={["#a37bff", "#5a22cc"]} />
          <Fill id={b} c={["#7a45ea", "#3d1494"]} />
          <path d="M-31 3c-3-46 63-46 61-2z" fill={A} {...line("#2c0f70")} />
          <path d="M-2-32c-8 8-11 20-11 34M-2-32c12 6 18 18 20 30" fill="none" {...line("#2c0f70", 1.6)} opacity=".45" />
          <path d="M-21-13q4-12 13-16" fill="none" {...line("#dccbff", 3.2)} opacity=".8" />
          <path d="M-4 0c20-8 46-4 56 8 2 4-2 6-6 5C30 8 14 7-4 8z" fill={B} {...line("#2c0f70")} />
          <circle cx="-1" cy="-32" r="3.500" fill="#c6f36b" {...line("#5b8a10", 1.4)} />
          <path d={STAR} transform="translate(4 -14) scale(1.05)" fill="#c6f36b" {...line("#5b8a10", 1.4)} />
        </>
      );
    case "6": // Party hat
      return (
        <>
          <Fill id={a} c={["#ff8fca", "#e0327f"]} />
          <path d="M-23 3C-14-18-6-36 1-50c8 14 16 32 23 53-14 6-33 6-47 0z" fill={A} {...line("#93164f")} />
          <path d="M-9-28c6 4 13 3 18-2l4 9c-8 6-18 7-26 3zM-18-8c12 7 26 7 37-1l4 10c-14 8-31 8-45 1z" fill="#ffe15c" />
          <path d="M-23 3C-14-18-6-36 1-50c8 14 16 32 23 53-14 6-33 6-47 0z" fill="none" {...line("#93164f")} />
          <circle cx="-3" cy="-14" r="2.600" fill="#62e0ff" />
          <circle cx="6" cy="-12" r="2.200" fill="#fff" />
          <path d="M1-50l-9-6M1-50l10-5M1-50l0-12M1-50l-11 3M1-50l11 4" fill="none" {...line("#62e0d0", 4)} />
          <circle cx="1" cy="-51" r="5" fill="#a6fff2" />
        </>
      );
    case "7": // Top hat
      return (
        <>
          <Fill id={a} c={["#5c5280", "#1f1833"]} />
          <path d="M-25 0c1-14-1-28-4-41 18-8 40-8 58 0-3 13-5 27-4 41z" fill={A} {...line("#0f0a1c")} />
          <ellipse cy="-41" rx="29" ry="6.500" fill="#6f6496" {...line("#0f0a1c")} />
          <path d="M-25.500-13q25 8 51 0l.5 13q-26 8-52 0z" fill="#e3263a" {...line("#8f0c20", 1.8)} />
          <path d="M-19-33l1 14" {...line("#b3a8d9", 4)} opacity=".6" />
          <path d="M-43 1c12-7 74-7 86 0 4 7-16 12-43 12S-47 8-43 1z" fill={A} {...line("#0f0a1c")} />
          <path d="M-32 2q10-3 20-3" {...line("#b3a8d9", 2.400)} opacity=".6" fill="none" />
        </>
      );
    case "8": // Golden crown
      return (
        <>
          <Fill id={a} c={GOLD} />
          <path d="M-30 4l-6-34c8 4 13 8 17 14 3-9 10-18 19-27 9 9 16 18 19 27 4-6 9-10 17-14L30 4c-18 7-42 7-60 0z" fill={A} {...line(GOLD_LINE, 2.600)} />
          <path d="M-29-4c18 6 40 6 58 0" fill="none" {...line(GOLD_LINE, 1.800)} opacity=".7" />
          <path d="M-27-18l3 11M-4-30q-5 8-7 15" fill="none" {...line("#fffbe0", 3)} opacity=".9" />
          {[[-36, -31], [0, -44], [36, -31]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="4.500" fill="#ffe36b" {...line(GOLD_LINE, 1.800)} />
          ))}
          <path d="M0-19l7 7-7 8-7-8z" fill="#ff3b5c" {...line("#8f0c20", 1.600)} />
          <path d="M-3-13l3-3" {...line("#ffc2cc", 1.800)} />
          <circle cx="-18" cy="-8" r="3.600" fill="#46c7ff" {...line("#1272a8", 1.400)} />
          <circle cx="18" cy="-8" r="3.600" fill="#46c7ff" {...line("#1272a8", 1.400)} />
        </>
      );
    case "9": // Wizard
      return (
        <>
          <Fill id={a} c={["#8f6bff", "#3f1ba8"]} />
          <path d="M-27 2C-20-22-12-44 4-56c9-7 22-5 27 4-9-1-14 3-16 9 1 16 6 31 13 45z" fill={A} {...line("#230c66")} />
          <path d="M15-43c-6 1-10 3-14 7" fill="none" {...line("#230c66", 2)} opacity=".6" />
          <path d="M-15-16c4-12 8-20 14-27" fill="none" {...line("#d5c6ff", 3.400)} opacity=".7" />
          <path d="M-27-5c18 7 38 7 54 0l3 8c-20 8-41 8-60 0z" fill="#ffc62b" {...line(GOLD_LINE, 1.800)} />
          <path d="M-46 4c14-6 78-6 92 0 3 8-18 12-46 12S-49 12-46 4z" fill={A} {...line("#230c66")} />
          <path d={STAR} transform="translate(0 -19)" fill="#ffe36b" {...line(GOLD_LINE, 1.400)} />
          <path d="M14-30h.1M17-14h.1M-11-29h.1" {...line("#ffe9a0", 4)} />
        </>
      );
    case "a": // Halo
      return (
        <g className="avatar-hover">
          <ellipse cy="-21" rx="30" ry="9.500" fill="none" stroke="#ffe36b" strokeWidth="14" opacity=".28" />
          <ellipse cy="-21" rx="30" ry="9.500" fill="none" stroke={GOLD_LINE} strokeWidth="9" />
          <ellipse cy="-21" rx="30" ry="9.500" fill="none" stroke="#ffcb33" strokeWidth="5.800" />
          <path d="M-28-24c5-5 17-7 29-7" fill="none" {...line("#fffbe0", 2.400)} />
        </g>
      );
    case "b": // Graduation cap
      return (
        <>
          <Fill id={a} c={["#5d5387", "#262042"]} />
          <path d="M-27-13v14c16 10 38 10 54 0v-14z" fill="#2e2750" {...line("#130e26")} />
          <path d="M0-38c18 5 34 11 49 18C34-12 18-6 0-1-18-6-34-12-49-20-34-27-18-33 0-38z" fill={A} {...line("#130e26")} />
          <path d="M-36-21c12-5 22-9 34-12" fill="none" {...line("#a79ed1", 2.600)} opacity=".7" />
          <path d="M0-20c14 1 26 4 35 8v16" fill="none" {...line(GOLD_LINE, 4.600)} />
          <path d="M0-20c14 1 26 4 35 8v16" fill="none" {...line("#ffcb33", 2.600)} />
          <path d="M31 3h8l3 13c-5 2-9 2-14 0z" fill="#ffcb33" {...line(GOLD_LINE, 1.600)} />
          <ellipse cy="-20" rx="5" ry="2.600" fill="#ffcb33" {...line(GOLD_LINE, 1.400)} />
        </>
      );
    case "c": // Cowboy
      return (
        <>
          <Fill id={a} c={["#dc9a58", "#93551f"]} />
          <path d="M-26 2c-1-16 1-30 8-37 7-5 13 0 18 3 5-3 11-8 18-3 7 7 9 21 8 37z" fill={A} {...line("#4f2908")} />
          <path d="M0-32c1 7 0 12-2 17" fill="none" {...line("#4f2908", 2)} opacity=".5" />
          <path d="M-17-29q-3 6-3 13" fill="none" {...line("#ffd9a8", 3.400)} opacity=".7" />
          <path d="M-26-10c17 6 35 6 52 0v10c-17 6-35 6-52 0z" fill="#5a2c10" {...line("#34170a", 1.600)} />
          <path d={STAR} transform="translate(0 -3) scale(.72)" fill="#ffcb33" {...line(GOLD_LINE, 1.600)} />
          <path d="M-54-11C-46-2-30 0 0 0s46-2 54-11c6 2 4 9-2 13C40 12 22 15 0 15S-40 12-52 2c-6-4-8-11-2-13z" fill={A} {...line("#4f2908")} />
        </>
      );
    case "d": // Flower crown
      return (
        <>
          <path d="M-33 6C-22-9 22-9 33 6" fill="none" {...line("#1f6b2c", 7)} />
          <path d="M-33 6C-22-9 22-9 33 6" fill="none" {...line("#4fb84a", 3.800)} />
          {[-23, -8, 8, 23].map((x) => (
            <path key={x} d="M0 0c-6-3-6-10-1-13 5 3 6 9 1 13z" transform={`translate(${x} ${Math.abs(x) / 9 - 4}) rotate(${x * 1.5})`} fill="#6fd25f" {...line("#1f6b2c", 1.600)} />
          ))}
          {FLOWERS.map(([x, y, color, dark]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map((r) => (
                <ellipse key={r} cy="-6.200" rx="4.700" ry="5.400" fill={color} {...line(dark, 1.500)} transform={`rotate(${r})`} />
              ))}
              <circle r="3.800" fill="#fff3b8" {...line("#c98a00", 1.300)} />
            </g>
          ))}
        </>
      );
    case "e": // Headphones
      return (
        <>
          <Fill id={a} c={["#ff7f9f", "#d9214f"]} />
          <path d="M-40 26C-44-28 44-28 40 26" fill="none" {...line("#1b1530", 10)} />
          <path d="M-40 26C-44-28 44-28 40 26" fill="none" {...line("#4c4370", 5.400)} />
          <path d="M-24-8C-14-15 4-17 14-14" fill="none" {...line("#a79ed1", 2.400)} opacity=".8" />
          {[-1, 1].map((s) => (
            <g key={s} transform={`scale(${s} 1)`}>
              <rect x="31" y="10" width="20" height="31" rx="10" fill={A} {...line("#7d0f2c")} />
              <rect x="28" y="13" width="8" height="25" rx="4" fill="#2b2444" {...line("#1b1530", 1.600)} />
              <path d="M44 17v10" {...line("#ffd3dd", 3)} opacity=".8" />
            </g>
          ))}
        </>
      );
    case "f": // Chef
      return (
        <>
          <Fill id={a} c={["#ffffff", "#d6def0"]} />
          <path d="M-25-5c-20-4-18-32 2-31 4-18 42-18 46 0 20-1 22 27 2 31z" fill={A} {...line("#8c9abb")} />
          <path d="M-11-12c-1-7-4-10-7-12M2-12v-15M13-12c1-7 4-9 7-11" fill="none" {...line("#a9b5d1", 2.200)} />
          <path d="M-27-10c18-5 36-5 54 0v13c-18 6-36 6-54 0z" fill="#f6f8ff" {...line("#8c9abb")} />
          <path d={STAR} transform="translate(0 -3.500) scale(.6)" fill="#ff6145" />
        </>
      );
    case "g": // Astronaut helmet
      return (
        <>
          <radialGradient id={a}>
            <stop offset=".55" stopColor="#bfe6ff" stopOpacity=".12" />
            <stop offset="1" stopColor="#7cc4ff" stopOpacity=".5" />
          </radialGradient>
          <circle cy="26" r="52" fill={A} stroke="#6a7a99" strokeWidth="8" />
          <circle cy="26" r="52" fill="none" stroke="#f3f7ff" strokeWidth="4.600" />
          <path d="M-38 12c4-14 14-24 27-28" fill="none" {...line("#fff", 6)} opacity=".95" />
          <path d="M-41 24h.1" {...line("#fff", 6)} opacity=".95" />
          <path d="M34 50c-5 7-11 12-18 15" fill="none" {...line("#fff", 3.400)} opacity=".6" />
          <path d="M0-27v-11" {...line("#6a7a99", 5)} />
          <circle cy="-42" r="5.500" fill="#ff4f5e" {...line("#8f0c20", 1.800)} />
          <circle cx="-1.500" cy="-43.500" r="1.600" fill="#ffc9ce" />
        </>
      );
    case "h": // Plis: the white felt cap
      return (
        <>
          <Fill id={a} c={["#ffffff", "#ddd5c6"]} />
          <path d="M-31 4C-34-16-26-35-10-39-4-42 4-42 10-39 26-35 34-16 31 4 12 12-12 12-31 4z" fill={A} {...line("#8d8371", 2.400)} />
          <path d="M-20-12c2-9 7-16 14-19" fill="none" {...line("#fff", 5)} opacity=".95" />
          <path d="M-30-1C-12 7 12 7 30-1" fill="none" {...line("#a89f8c", 1.800)} opacity=".7" />
          <path d="M14-27h.1M21-16h.1M6-18h.1M-2-28h.1M16-6h.1M-9-6h.1" {...line("#c9bfae", 2.200)} />
        </>
      );
    case "i": // Pirate
      return (
        <>
          <Fill id={a} c={["#4a4170", "#17112b"]} />
          <path d="M-48 6C-40-6-32-14-25-28c10-14 40-14 50 0C32-14 40-6 48 6 22-7-22-7-48 6z" fill={A} {...line("#0b0717")} />
          <path d="M-45 3C-22-9 22-9 45 3" fill="none" {...line(GOLD_LINE, 4.600)} />
          <path d="M-45 3C-22-9 22-9 45 3" fill="none" {...line("#ffcb33", 2.600)} />
          <path d="M-11-12l22-8M-11-20l22 8" {...line("#efe9ff", 3.600)} />
          <path d="M0-31c7 0 10 5 9 10 0 3-2 4-4 5v3H-5v-3c-2-1-4-2-4-5-1-5 2-10 9-10z" fill="#fff" {...line("#0b0717", 1.600)} />
          <path d="M-3.500-21.500h.1M3.500-21.500h.1" {...line("#17112b", 4.400)} />
        </>
      );
    case "j": // Viking
      return (
        <>
          <Fill id={a} c={["#dfe7f7", "#8090b4"]} />
          <Fill id={b} c={["#fffbe9", "#e3c48c"]} />
          {[1, -1].map((k) => (
            <path key={k} transform={`scale(${k} 1)`} d="M24-12c12 1 19-7 17-24 12 8 16 27 5 37-6 6-15 7-21 4z" fill={B} {...line("#7a5a22")} />
          ))}
          <path d="M-31 3c-3-46 65-46 62 0z" fill={A} {...line("#3f4d70")} />
          <path d="M-20-12q4-13 14-17" fill="none" {...line("#fff", 4)} opacity=".85" />
          <path d="M-6-33h12l2 34H-8z" fill="#ffcb33" {...line(GOLD_LINE, 2)} />
          <path d="M-33-7c20-7 46-7 66 0v11c-20-6-46-6-66 0z" fill="#ffcb33" {...line(GOLD_LINE, 2)} />
          <path d="M-25-3h.1M-13-5h.1M0-5.500h.1M13-5h.1M25-3h.1" {...line(GOLD_LINE, 4.400)} />
        </>
      );
    case "k": // Propeller cap
      return (
        <>
          <path d="M-31 4c-3-46 65-46 62 0z" fill="#ffd23f" {...line("#1b1530")} />
          <path d="M-31 4C-32-16-20-30 0-31-10-22-13-8-13 4z" fill="#ff4f5e" />
          <path d="M31 4C32-16 20-30 0-31 10-22 13-8 13 4z" fill="#2f8fe8" />
          <path d="M-13 4C-13-8-10-22 0-31 10-22 13-8 13 4" fill="none" {...line("#1b1530", 1.800)} opacity=".55" />
          <path d="M-31 4c-3-46 65-46 62 0z" fill="none" {...line("#1b1530")} />
          <path d="M-22-10q4-10 12-14" fill="none" {...line("#fff", 3.400)} opacity=".75" />
          <path d="M-33 3c20-8 46-8 66 0 3 3 1 7-3 7C10 5-10 5-30 10c-4 0-6-4-3-7z" fill="#5fd06a" {...line("#1b1530")} />
          <path d="M0-31v-9" {...line("#1b1530", 5)} />
          <g className="avatar-propeller">
            <path d="M0-43c-10-8-24-8-30-2 6 6 20 7 30 2zM0-43c10-8 24-8 30-2-6 6-20 7-30 2z" fill="#ff8a3d" {...line("#1b1530", 2)} />
          </g>
          <circle cy="-43" r="4" fill="#ffd23f" {...line("#1b1530", 1.800)} />
        </>
      );
    case "l": // Ninja band
      return (
        <>
          <Fill id={a} c={["#ff5a64", "#b3122b"]} />
          <path d="M35-1c10-2 17-8 21-16 2 7 1 13-3 18 5 0 9 2 12 6-9 4-20 3-29-2z" fill={A} {...line("#7d0a1c")} />
          <path d="M-37 1C-22-11 22-11 37 1l2 10C22-1-22-1-39 11z" fill={A} {...line("#7d0a1c")} />
          <rect x="-15" y="-11" width="30" height="14" rx="4" fill="#dfe7f7" {...line("#3f4d70", 2)} />
          <path d="M0-10l1.800 4.200L6-4 1.800-2.200 0 2l-1.800-4.200L-6-4l4.200-1.800z" fill="#3f4d70" />
          <path d="M-10-7h.1M10-7h.1" {...line("#3f4d70", 2.600)} />
        </>
      );
    case "m": // Burning hair
      return (
        <>
          <Fill id={a} c={["#ffb21f", "#f0361c"]} />
          <Fill id={b} c={["#fff6a8", "#ffb21f"]} />
          <g className="avatar-flame">
            <path d="M-32 5c-8-14-5-27 4-37 0 7 2 11 6 14 0-16 7-27 20-36-1 11 3 17 9 23 1-5 1-9 0-13 13 8 19 19 17 32 4-3 6-6 7-10 7 10 7 20 1 28C15-2-15-2-32 5z" fill={A} {...line("#9c1d0a")} />
            <path d="M-21 0c-4-8-2-15 3-21 1 5 3 8 7 9 0-9 4-16 11-21 0 8 3 12 8 16 2-2 3-4 3-7 7 7 9 15 7 23C6-4-9-4-21 0z" fill={B} />
          </g>
        </>
      );
    default:
      return null;
  }
}

/** Glasses: (0,0) is between the eyes, which are `x` away on each side. */
export function Glasses({ code, x, id }: { code: string; x: number; id: string }) {
  const a = `${id}ga`;
  const b = `${id}gb`;
  const A = `url(#${a})`;
  const B = `url(#${b})`;
  const both = (node: (side: number) => React.ReactNode) =>
    [-1, 1].map((s) => (
      <g key={s} transform={`translate(${s * x} 0)`}>
        {node(s)}
      </g>
    ));
  const bridge = (color: string) => (
    <path d={`M${-x + 12} -3Q0 -8 ${x - 12} -3M${-x - 13} -3l-9 -3M${x + 13} -3l9 -3`} fill="none" {...line(color, 4)} />
  );
  const glint = <path d="M-8-6l-2 8M-2-8l-4 14" {...line("#fff", 3)} opacity=".6" />;
  switch (code) {
    case "1": // Sunglasses
      return (
        <>
          <Fill id={a} c={["#15101f", "#5a4a8a"]} />
          {bridge("#15101f")}
          {both(() => (
            <>
              <path d="M-16-9c0-3 2-4 5-4h22c3 0 5 1 5 4 1 14-5 23-16 23S-17 5-16-9z" fill={A} {...line("#0b0714", 2.600)} />
              {glint}
            </>
          ))}
        </>
      );
    case "2": // Round
      return (
        <>
          {bridge("#7a3f18")}
          {both(() => (
            <>
              <circle r="15" fill="#e8f5ff" fillOpacity=".28" stroke="#5a2c10" strokeWidth="5" />
              <circle r="15" fill="none" stroke="#c9803f" strokeWidth="2.400" />
              <path d="M-9-6q2-4 6-5" fill="none" {...line("#fff", 2.600)} opacity=".9" />
            </>
          ))}
        </>
      );
    case "3": // Hearts
      return (
        <>
          <Fill id={a} c={["#ff7fb0", "#e0175a"]} />
          {bridge("#a80f42")}
          {both(() => (
            <>
              <path d="M0 16C-22 3-19-14-9-14c5 0 8 4 9 8 1-4 4-8 9-8 10 0 13 17-9 30z" fill={A} {...line("#8f0a36", 2.600)} />
              <path d="M-11-4q0-4 3-5" fill="none" {...line("#ffe0ec", 3)} />
            </>
          ))}
        </>
      );
    case "4": // Stars
      return (
        <>
          <Fill id={a} c={GOLD} />
          {bridge(GOLD_LINE)}
          {both(() => (
            <>
              <path d={STAR} transform="scale(2.050)" fill={A} stroke={GOLD_LINE} strokeWidth="1.300" strokeLinejoin="round" />
              <path d="M-6-5q1-3 3-6" fill="none" {...line("#fffbe0", 3)} />
            </>
          ))}
        </>
      );
    case "5": { // New Year's numbers
      const y = String(newYear());
      return (
        <>
          <Fill id={a} c={GOLD} />
          {bridge(GOLD_LINE)}
          {[y.slice(0, 2), y.slice(2)].map((t, i) => (
            <text
              key={i}
              x={i ? x + 1 : -x - 1}
              y="13"
              textAnchor="middle"
              fontSize="36"
              fontWeight="700"
              fontFamily={DISPLAY}
              fill={A}
              stroke="#8a4a00"
              strokeWidth="5"
              paintOrder="stroke"
              strokeLinejoin="round"
              suppressHydrationWarning
            >
              {t}
            </text>
          ))}
          <path d={STAR} transform="translate(0 -17) scale(.8)" fill="#ff5fa8" {...line("#93164f", 1.600)} />
        </>
      );
    }
    case "6": // Ski goggles
      return (
        <>
          <linearGradient id={a} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd65c" />
            <stop offset=".5" stopColor="#ff6f4e" />
            <stop offset="1" stopColor="#b02fd0" />
          </linearGradient>
          <path d="M-43-3h86" {...line("#2a1d52", 11)} />
          <path d="M-43-3h86" {...line("#7432ee", 5)} />
          <path d="M-32-16h64c5 0 8 4 8 9 0 18-12 25-24 22-7-2-9-6-16-6s-9 4-16 6c-12 3-24-4-24-22 0-5 3-9 8-9z" fill="#fff" {...line("#6a7a99", 2.400)} />
          <path d="M-30-11h60c3 0 4 2 4 5 0 12-8 17-17 15-7-2-9-5-17-5s-10 3-17 5c-9 2-17-3-17-15 0-3 1-5 4-5z" fill={A} />
          <path d="M-22-7l-5 10M-13-7l-6 12M16-7l-3 6" {...line("#fff", 3.600)} opacity=".75" />
        </>
      );
    case "7": // 3D
      return (
        <>
          {bridge("#b9c4dc")}
          <rect x={-x - 17} y="-14" width={2 * x + 34} height="28" rx="6" fill="#f8faff" {...line("#8c9abb", 2.400)} />
          {both((s) => (
            <>
              <rect x="-13" y="-9.500" width="26" height="19" rx="4" fill={s < 0 ? "#ff3b4e" : "#1fa8ff"} {...line(s < 0 ? "#a10f20" : "#0f5f9a", 1.600)} />
              <path d="M-8-5l-2 7M-2-6l-3 10" {...line("#fff", 2.600)} opacity=".6" />
            </>
          ))}
        </>
      );
    case "8": // Monocle
      return (
        <g transform={`translate(${x} 0)`}>
          <circle r="15" fill="#e8f5ff" fillOpacity=".35" stroke={GOLD_LINE} strokeWidth="6" />
          <circle r="15" fill="none" stroke="#ffcb33" strokeWidth="3" />
          <path d="M-9-6q2-4 6-5" fill="none" {...line("#fff", 2.800)} />
          <path d="M13 9c9 12 6 24-3 32" fill="none" {...line("#e0a100", 2.600)} strokeDasharray="1 4.500" />
        </g>
      );
    case "9": // Pixel
      return (
        <>
          <path d="M-44-11h88v7h-5v7h-5v7h-7v5H11v-5H5V4H-5v6h-6v5h-16v-5h-7V3h-5v-7h-5z" fill="#15101f" />
          <path d="M-28-4h5.500v5.500H-28zM-22.500 1.500h5.500V7h-5.500zM-17-4h5.500v5.500H-17zM13-4h5.500v5.500H13zM18.500 1.500H24V7h-5.500zM24-4h5.500v5.500H24z" fill="#fff" />
        </>
      );
    case "a": // Robot visor
      return (
        <>
          <Fill id={a} c={["#4a3f78", "#130c26"]} />
          <Fill id={b} c={["#e6ecfa", "#8c9abb"]} />
          <rect x="-43" y="-15" width="86" height="30" rx="14" fill={B} {...line("#4a587a", 2.400)} />
          <rect x="-37" y="-10" width="74" height="20" rx="10" fill={A} />
          <path d="M-29-5h26" {...line("#fff", 2.600)} opacity=".35" />
          <g className="avatar-scan">
            <rect x="-17" y="-3" width="34" height="9" rx="4.500" fill="#2ef2c9" opacity=".35" />
            <rect x="-12" y="-1" width="24" height="5" rx="2.500" fill="#8dffe9" />
          </g>
        </>
      );
    case "b": // Eye patch
      return (
        <>
          <path d="M-44-15C-20-20 20-22 44-6" fill="none" {...line("#0b0717", 4.400)} />
          <g transform={`translate(${-x} 0)`}>
            <path d="M-14-11c8-4 20-4 28 0 2 13-3 25-14 25S-16 2-14-11z" fill="#241a3d" {...line("#0b0717", 2.400)} />
            <path d="M-8-6q4-2 9-2" fill="none" {...line("#a79ed1", 2.600)} opacity=".8" />
          </g>
        </>
      );
    case "c": // Diving mask
      return (
        <>
          <Fill id={a} c={["#ffe15c", "#f59a1d"]} />
          <path d="M36 8c12 4 15-4 14-16l-3-34" fill="none" {...line("#8a4a00", 11)} />
          <path d="M36 8c12 4 15-4 14-16l-3-34" fill="none" {...line("#ffb52e", 6)} />
          <path d="M47-40v-8" {...line("#e0304f", 9)} />
          <path d="M-30-17h60c7 0 10 5 9 12-1 15-9 23-20 22-8 0-10-8-19-8s-11 8-19 8c-11 1-19-7-20-22-1-7 2-12 9-12z" fill={A} {...line("#8a4a00", 2.400)} />
          <path d="M-29-11h58c3 0 5 2 5 6-1 11-7 16-14 16-7-1-9-8-20-8s-13 7-20 8c-7 0-13-5-14-16 0-4 2-6 5-6z" fill="#aeeaff" fillOpacity=".45" {...line("#8a4a00", 1.600)} />
          <path d="M-27-7l-3 7M-20-8l-6 14M17-8l-4 9" {...line("#fff", 3)} opacity=".85" />
        </>
      );
    case "d": // Lightning
      return (
        <>
          <Fill id={a} c={["#7df3ff", "#5b4bff"]} />
          {bridge("#2b1a9c")}
          {both((k) => (
            <g transform={`scale(${k} 1)`}>
              <path d="M-15-6L12-17 7-5l11-1L-6 17l3-12-13 1z" fill={A} {...line("#2b1a9c", 2.600)} />
              <path d="M-7-5L4-10" {...line("#fff", 3)} opacity=".9" />
            </g>
          ))}
        </>
      );
    default:
      return null;
  }
}

function Scarf({ id, colors, dark, stripes }: { id: string; colors: [string, string]; dark: string; stripes?: string }) {
  const f = `url(#${id}na)`;
  return (
    <>
      <Fill id={`${id}na`} c={colors} />
      <path d="M11 5c3 10 4 20 4 31 5 4 12 4 17 1 0-12-2-23-6-34z" fill={f} {...line(dark)} />
      <path d="M17 38v5M22 39v5M27 38v5" {...line(dark, 2.200)} />
      {stripes && <path d="M15.500 18c5 2 9 1 14-1l1.500 7c-5 2-10 3-15 1z" fill={stripes} />}
      <path d="M-34-9C-22 2 22 2 34-9c7 4 7 13 1 18C20 20-20 20-35 9c-6-5-6-14 1-18z" fill={f} {...line(dark)} />
      {stripes && <path d="M-25-3.500l7 2.500-1 16-8-3zM-6 0h12l-1 17h-10zM25-3.500L18-1l1 16 8-3z" fill={stripes} />}
      <path d="M-30 0C-18 8 2 9 14 7" fill="none" {...line("#fff", 2.600)} opacity=".4" />
    </>
  );
}

/** Neckwear: (0,0) is just under the chin. */
export function Neck({ code, id }: { code: string; id: string }) {
  const a = `${id}na`;
  const A = `url(#${a})`;
  switch (code) {
    case "1":
      return <Scarf id={id} colors={["#ff7a80", "#d21f3c"]} dark="#8f0c20" />;
    case "4":
      return <Scarf id={id} colors={["#4fd07e", "#158043"]} dark="#0a5226" stripes="#ffffff" />;
    case "2": // Bow tie
      return (
        <>
          <Fill id={a} c={["#a37bff", "#5a22cc"]} />
          <path d="M0 5c-8-10-18-14-24-11-4 7-4 17 0 24C-18 21-8 16 0 5zM0 5c8-10 18-14 24-11 4 7 4 17 0 24C18 21 8 16 0 5z" fill={A} {...line("#2c0f70", 2.400)} />
          <path d="M-19 0h.1M-13 9h.1M19 0h.1M13 9h.1M-20 11h.1M20 11h.1" {...line("#e9ddff", 4)} />
          <rect x="-6" y="-2" width="12" height="14" rx="5" fill="#7a45ea" {...line("#2c0f70", 2.200)} />
        </>
      );
    case "3": // Medal
      return (
        <>
          <Fill id={a} c={GOLD} />
          <path d="M-25-7L-4 20h8L25-7l-9-1L0 12-16-8z" fill="#e3263a" {...line("#8f0c20", 2)} />
          <path d="M-20.500-7.500L0 16 20.500-7.500" fill="none" {...line("#fff", 2)} opacity=".85" />
          <circle cy="28" r="14" fill={A} {...line(GOLD_LINE, 2.600)} />
          <circle cy="28" r="9.500" fill="none" {...line(GOLD_LINE, 1.400)} opacity=".6" />
          <path d={STAR} transform="translate(0 28.500) scale(.85)" fill="#fffbe0" {...line(GOLD_LINE, 1.200)} />
        </>
      );
    case "5": // Jingle bell
      return (
        <>
          <Fill id={a} c={GOLD} />
          <path d="M-31-7C-18 10 18 10 31-7" fill="none" {...line("#8f0c20", 12)} />
          <path d="M-31-7C-18 10 18 10 31-7" fill="none" {...line("#f0384e", 7.500)} />
          <path d="M0 5c10 0 13 8 13 15H-13C-13 13-10 5 0 5z" fill={A} {...line(GOLD_LINE, 2.400)} />
          <path d="M-13 20h26c0 6-6 9-13 9s-13-3-13-9z" fill="#f0a91a" {...line(GOLD_LINE, 2.400)} />
          <path d="M0 23v3" {...line("#6b3a00", 4)} />
          <path d="M-7 14q1-4 4-5" fill="none" {...line("#fffbe0", 2.600)} />
        </>
      );
    case "6": // Tie
      return (
        <>
          <Fill id={a} c={["#5cc0ff", "#1266c2"]} />
          <path d="M-28-8L0 5 28-8l-5 13L4 8H-4L-23 5z" fill="#fff" {...line("#8c9abb", 2)} />
          <path d="M-5 14l-6 24L0 49l11-11-6-24z" fill={A} {...line("#0b3f7d", 2.400)} />
          <path d="M-8 29l14-8M-11 38l20-12M-5 44l13-8" {...line("#d6efff", 3)} />
          <path d="M-8 3H8l-3 12H-5z" fill="#2f8fe8" {...line("#0b3f7d", 2.200)} />
        </>
      );
    case "7": // Cape clasp (the cape itself hangs behind)
      return (
        <>
          <Fill id={a} c={GOLD} />
          <path d="M-32-9C-18 8 18 8 32-9l3 9C20 17-20 17-35 0z" fill="#e3263a" {...line("#7d0a1c")} />
          <circle cy="8" r="9" fill={A} {...line(GOLD_LINE, 2.400)} />
          <path d={STAR} transform="translate(0 8.500) scale(.6)" fill="#e3263a" />
        </>
      );
    case "8": // Gold chain
      return (
        <>
          <Fill id={a} c={GOLD} />
          <path d="M-28-6C-22 26 22 26 28-6" fill="none" {...line(GOLD_LINE, 9)} />
          <path d="M-28-6C-22 26 22 26 28-6" fill="none" {...line("#ffcb33", 5.600)} strokeDasharray="3 7" />
          <circle cy="25" r="12" fill={A} {...line(GOLD_LINE, 2.600)} />
          <text y="31.500" textAnchor="middle" fontSize="18" fontWeight="700" fill="#8a4a00" fontFamily={DISPLAY}>
            Q
          </text>
        </>
      );
    case "c":
      return <Scarf id={id} colors={["#ff4a52", "#c8102e"]} dark="#5a0714" stripes="#1b1220" />;
    case "9": // Flower garland
      return (
        <>
          <path d="M-29-7C-20 18 20 18 29-7" fill="none" {...line("#1f6b2c", 5)} />
          {[
            [-28, -5, "#ff7ab8", "#b8246f"],
            [-20, 6, "#ffd65c", "#c98a00"],
            [-8, 12, "#ff7a5c", "#c23a1c"],
            [28, -5, "#ff7ab8", "#b8246f"],
            [20, 6, "#ffd65c", "#c98a00"],
            [8, 12, "#ff7a5c", "#c23a1c"],
          ].map(([fx, fy, color, dark]) => (
            <g key={fx} transform={`translate(${fx} ${fy})`}>
              {[0, 72, 144, 216, 288].map((r) => (
                <ellipse key={r} cy="-4.800" rx="3.900" ry="4.500" fill={String(color)} {...line(String(dark), 1.300)} transform={`rotate(${r})`} />
              ))}
              <circle r="2.800" fill="#fff3b8" />
            </g>
          ))}
        </>
      );
    case "a": // Camera
      return (
        <>
          <Fill id={a} c={["#5c5280", "#1f1833"]} />
          <path d="M-27-7L-13 18M27-7L13 18" {...line("#7a3f18", 4)} />
          <path d="M-8 13l3-5H5l3 5z" fill="#6f6496" {...line("#0f0a1c", 2)} />
          <rect x="-18" y="13" width="36" height="25" rx="6" fill={A} {...line("#0f0a1c", 2.400)} />
          <circle cy="26" r="9" fill="#dfe7f7" {...line("#0f0a1c", 2)} />
          <circle cy="26" r="5.500" fill="#2f8fe8" {...line("#0f0a1c", 1.600)} />
          <circle cx="-2" cy="24" r="1.800" fill="#fff" />
          <path d="M13 18h.1" {...line("#ff4f5e", 4)} />
        </>
      );
    default:
      return null;
  }
}

/** Angel wings, drawn behind the body like the cape. */
export function Wings({ id }: { id: string }) {
  return (
    <>
      <Fill id={`${id}wing`} c={["#ffffff", "#c9d9ff"]} />
      {[0, 1].map((k) => (
        <g key={k} transform={k ? "translate(120 0) scale(-1 1)" : undefined}>
          <g className="avatar-wing">
            <path d="M42 106C32 84 10 74-14 78c-3 8 0 14 5 18-6 2-7 9-2 14-4 4-3 11 4 13-1 6 4 11 12 10 4 6 12 6 18 1 10-2 17-12 19-28z" fill={`url(#${id}wing)`} {...line("#7f93cc", 2.600)} />
            <path d="M-9 96c12-2 24 1 33 8M-11 110c12-3 22-1 32 4M-7 123c11-3 19-3 28-1" fill="none" {...line("#9db0e6", 2.200)} />
          </g>
        </g>
      ))}
    </>
  );
}

/** The superhero cape, drawn behind the body in the character's coordinates. */
export function Cape({ id }: { id: string }) {
  return (
    <>
      <Fill id={`${id}cape`} c={["#ff5a64", "#a30d26"]} />
      <path d="M36 94C16 110 4 134 1 154c9 5 18 4 27-1 10 6 22 7 32 2 10 5 22 4 32-2 9 5 18 6 27 1-3-20-15-44-35-60z" fill={`url(#${id}cape)`} {...line("#7d0a1c", 2.600)} />
      <path d="M26 118c-5 10-8 20-9 31M94 118c5 10 8 20 9 31" fill="none" {...line("#7d0a1c", 2.200)} opacity=".5" />
    </>
  );
}
