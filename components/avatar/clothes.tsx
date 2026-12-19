import { newYear } from "@/lib/season";

const DISPLAY = "var(--font-fredoka), sans-serif";

const FLOWERS: [number, number, string][] = [
  [-29, 1, "#ff7ab5"],
  [-15, -7, "#ffd65c"],
  [0, -9, "#ff6145"],
  [15, -7, "#b58cff"],
  [29, 1, "#62c8ff"],
];

/** Hats: (0,0) is the middle of the brim, on top of the head. */
export function Hat({ code }: { code: string }) {
  switch (code) {
    case "1": // Santa
      return (
        <>
          <path d="M-29 0C-27-34-2-48 22-34c12 7 18 16 19 26-9-9-14-10-19-8L27 0z" fill="#e3263a" />
          <path d="M22-16c-6-8-14-12-22-13" stroke="#b3142a" strokeWidth="3" fill="none" strokeLinecap="round" />
          <rect x="-35" y="-7" width="70" height="15" rx="7.5" fill="#fff" />
          <circle cx="41" cy="-6" r="8" fill="#fff" />
        </>
      );
    case "2": // Reindeer antlers
      return (
        <>
          {[1, -1].map((s) => (
            <path
              key={s}
              transform={`scale(${s} 1)`}
              d="M14 0C16-14 24-20 26-36M20-13c8 0 14-4 17-12M25-25c-6-2-9-7-9-12"
              stroke="#8a5426"
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
          ))}
          <path d="M-30 3Q0-12 30 3" stroke="#e3263a" strokeWidth="6" fill="none" strokeLinecap="round" />
          <circle cx="0" cy="-4" r="5" fill="#ffd23f" />
        </>
      );
    case "3": // Elf
      return (
        <>
          <path d="M-29 0C-20-22-8-40 14-50c-3 18 6 34 15 50z" fill="#1faa59" />
          <path d="M-32 4l8-12 8 12 8-12 8 12 8-12 8 12 8-12 8 12z" fill="#e3263a" stroke="#e3263a" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="15" cy="-51" r="6.5" fill="#ffd23f" />
        </>
      );
    case "4": // Beanie
      return (
        <>
          <path d="M-31 0c0-44 62-44 62 0z" fill="#3b82f6" />
          <path d="M-18-19l6-8 6 8 6-8 6 8 6-8 6 8" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="-34" y="-8" width="68" height="14" rx="6" fill="#1d4ed8" />
          <circle cx="0" cy="-37" r="8" fill="#fff" />
        </>
      );
    case "5": // Cap
      return (
        <>
          <path d="M-30 1c0-40 60-40 60 0z" fill="#7432ee" />
          <path d="M4-3c22-4 42 0 48 8-12 4-32 3-48-1z" fill="#4b1ba6" />
          <path d="M-2-24l2.5 5.500 6 .6-4.500 4 1.300 6-5.300-3-5.300 3 1.300-6-4.500-4 6-.6z" fill="#c6f36b" />
        </>
      );
    case "6": // Party hat
      return (
        <>
          <path d="M-20 1L2-48 22 1q-21 8-42 0z" fill="#ff5fa8" />
          <path d="M-13-13q14 6 29 1M-5-31q8 3 14 0" stroke="#ffe15c" strokeWidth="5" fill="none" />
          <circle cx="2" cy="-49" r="7" fill="#62e0d0" />
        </>
      );
    case "7": // Top hat
      return (
        <>
          <path d="M-22 0l-3-40q25-7 50 0L22 0z" fill="#2b2440" />
          <path d="M-23-12q23 7 46 0v10q-23 7-46 0z" fill="#e3263a" />
          <ellipse cx="0" cy="1" rx="40" ry="7" fill="#1b1530" />
        </>
      );
    case "8": // Golden crown
      return (
        <>
          <path d="M-28 3l-5-32 17 13L0-38l16 22 17-13-5 32q-28 7-56 0z" fill="#ffd23f" stroke="#e69a00" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="0" cy="-9" r="5" fill="#e3263a" />
          <circle cx="-17" cy="-7" r="3.5" fill="#38bdf8" />
          <circle cx="17" cy="-7" r="3.5" fill="#38bdf8" />
        </>
      );
    case "9": // Wizard
      return (
        <>
          <path d="M-24 0C-16-24-6-46 18-58c-6 18 2 40 8 58z" fill="#5b32d6" />
          <ellipse cx="0" cy="1" rx="42" ry="8" fill="#43209f" />
          <path d="M-2-26l2.5 5.500 6 .6-4.500 4 1.300 6-5.300-3-5.300 3 1.300-6-4.500-4 6-.6z" fill="#ffd23f" />
          <circle cx="11" cy="-36" r="3" fill="#ffd23f" />
          <circle cx="15" cy="-14" r="2.5" fill="#fff" />
        </>
      );
    case "a": // Halo
      return (
        <g className="avatar-hover">
          <ellipse cx="0" cy="-22" rx="27" ry="8" fill="none" stroke="#ffc62b" strokeWidth="6.5" />
          <ellipse cx="0" cy="-23.5" rx="27" ry="8" fill="none" stroke="#fff6c9" strokeWidth="2" />
        </g>
      );
    case "b": // Graduation cap
      return (
        <>
          <path d="M-25-12v12q25 12 50 0v-12z" fill="#2b2440" />
          <path d="M0-32l44 16L0 0l-44-16z" fill="#3b3160" />
          <path d="M0-16l31 5v16" stroke="#ffd23f" strokeWidth="3" fill="none" />
          <circle cx="31" cy="7" r="4.5" fill="#ffd23f" />
        </>
      );
    case "c": // Cowboy
      return (
        <>
          <path d="M-22 0c-2-30 8-40 22-30 14-10 24 0 22 30z" fill="#b9733a" />
          <path d="M-23-10q23 7 46 0v8q-23 7-46 0z" fill="#6b3a17" />
          <path d="M-50-10c8 12 20 10 50 10s42 2 50-10C46 10 26 12 0 12s-46-2-50-22z" fill="#a4622d" />
        </>
      );
    case "d": // Flower crown
      return (
        <>
          <path d="M-32 4Q0-16 32 4" stroke="#3f9a2b" strokeWidth="5" fill="none" />
          {FLOWERS.map(([x, y, color]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map((r) => (
                <circle key={r} cx="0" cy="-5" r="4.2" fill={color} transform={`rotate(${r})`} />
              ))}
              <circle r="3" fill="#fff8d6" />
            </g>
          ))}
        </>
      );
    case "e": // Headphones
      return (
        <>
          <path d="M-40 24C-41-22 41-22 40 24" stroke="#2b2440" strokeWidth="7" fill="none" strokeLinecap="round" />
          {[-41, 41].map((x) => (
            <g key={x}>
              <rect x={x - 8} y="14" width="16" height="27" rx="8" fill="#ff4f7b" />
              <rect x={x - 4} y="19" width="8" height="17" rx="4" fill="#ffb3c7" />
            </g>
          ))}
        </>
      );
    case "f": // Chef
      return (
        <>
          <path d="M-24-4c-20-8-14-34 4-30 4-16 36-16 40 0 18-4 24 22 4 30z" fill="#fff" stroke="#d9d2ea" strokeWidth="2" />
          <path d="M-24-9h48v12q-24 7-48 0z" fill="#f1ebfc" stroke="#d9d2ea" strokeWidth="2" />
          <path d="M-9-14v-10M8-14v-11" stroke="#d9d2ea" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case "g": // Astronaut helmet
      return (
        <>
          <circle cx="0" cy="26" r="51" fill="#bfe6ff" fillOpacity=".28" stroke="#fff" strokeWidth="6" />
          <path d="M-36 6q8-18 24-23" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeOpacity=".9" />
          <path d="M0-28v-14" stroke="#cbd5e1" strokeWidth="4" />
          <circle cx="0" cy="-45" r="5" fill="#ff4f5e" />
        </>
      );
    default:
      return null;
  }
}

/** Glasses: (0,0) is between the eyes, which are `x` away on each side. */
export function Glasses({ code, x }: { code: string; x: number }) {
  const both = (node: (side: number) => React.ReactNode) =>
    [-1, 1].map((s) => (
      <g key={s} transform={`translate(${s * x} 0)`}>
        {node(s)}
      </g>
    ));
  const bridge = (color: string) => (
    <path
      d={`M${-x + 9} -2Q0 -7 ${x - 9} -2M${-x - 11} -3l-11 -3M${x + 11} -3l11 -3`}
      stroke={color}
      strokeWidth="3.5"
      fill="none"
      strokeLinecap="round"
    />
  );
  switch (code) {
    case "1": // Sunglasses
      return (
        <>
          {bridge("#15101f")}
          {both(() => (
            <>
              <path d="M-13-9h26c2 14-4 21-13 21S-15 5-13-9z" fill="#15101f" />
              <path d="M-7-5l-2 8M-1-5l-3 10" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" strokeLinecap="round" />
            </>
          ))}
        </>
      );
    case "2": // Round
      return (
        <>
          {bridge("#5b2a16")}
          {both(() => (
            <circle r="12" fill="#fff" fillOpacity=".25" stroke="#5b2a16" strokeWidth="3.5" />
          ))}
        </>
      );
    case "3": // Hearts
      return (
        <>
          {bridge("#d81e5b")}
          {both(() => (
            <path d="M0 13C-18 2-15-11-7-11c4 0 7 4 7 6 0-2 3-6 7-6 8 0 11 13-7 24z" fill="#ff3d7f" stroke="#d81e5b" strokeWidth="2.5" />
          ))}
        </>
      );
    case "4": // Stars
      return (
        <>
          {bridge("#e69a00")}
          {both(() => (
            <path
              d="M0-16l4.800 10 11 1.400-8 7.600 2 11L0 8.600-9.800 14l2-11-8-7.600 11-1.400z"
              fill="#ffd23f"
              stroke="#e69a00"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ))}
        </>
      );
    case "5": { // New Year's numbers
      const y = String(newYear());
      return (
        <>
          {bridge("#e69a00")}
          {[y.slice(0, 2), y.slice(2)].map((t, i) => (
            <text
              key={i}
              x={i ? x + 2 : -x - 2}
              y="11"
              textAnchor="middle"
              fontSize="31"
              fontWeight="700"
              fontFamily={DISPLAY}
              fill="#ffd23f"
              stroke="#b45309"
              strokeWidth="4"
              paintOrder="stroke"
              strokeLinejoin="round"
              suppressHydrationWarning
            >
              {t}
            </text>
          ))}
        </>
      );
    }
    case "6": // Ski goggles
      return (
        <>
          <path d="M-39-3h78" stroke="#1d1135" strokeWidth="8" />
          <path
            d="M-27-13h54q6 0 6 8v5c0 12-14 15-22 12-5-2-6-5-11-5s-6 3-11 5c-8 3-22 0-22-12v-5q0-8 6-8z"
            fill="#ff8a3c"
            stroke="#fff"
            strokeWidth="4"
          />
          <path d="M-21-7l-5 11M-12-7l-5 11" stroke="#fff" strokeOpacity=".8" strokeWidth="3.5" strokeLinecap="round" />
        </>
      );
    case "7": // 3D
      return (
        <>
          {bridge("#fff")}
          {both((s) => (
            <rect x="-13" y="-10" width="26" height="20" rx="4" fill={s < 0 ? "#ff3b4e" : "#22b8ff"} fillOpacity=".85" stroke="#fff" strokeWidth="3.5" />
          ))}
        </>
      );
    case "8": // Monocle
      return (
        <g transform={`translate(${x} 0)`}>
          <circle r="12.5" fill="#fff" fillOpacity=".3" stroke="#e69a00" strokeWidth="4" />
          <path d="M11 6c8 12 4 24-2 34" stroke="#e69a00" strokeWidth="2.5" fill="none" strokeDasharray="3 3" />
        </g>
      );
    case "9": // Pixel
      return (
        <>
          <path d="M-40-9h80v6h-5v6h-5v6h-6v5H12V9H6V3H-6v6h-6v5h-12V9h-6V3h-5v-6h-5z" fill="#15101f" />
          <path d="M-24-3h5v5h-5zM-19 2h5v5h-5zM-14-3h5v5h-5zM11-3h5v5h-5zM16 2h5v5h-5zM21-3h5v5h-5z" fill="#fff" />
        </>
      );
    case "a": // Robot visor
      return (
        <>
          <rect x="-37" y="-11" width="74" height="22" rx="10" fill="#1d1135" stroke="#9aa7c7" strokeWidth="3" />
          <rect className="avatar-scan" x="-12" y="-3.5" width="24" height="7" rx="3.5" fill="#2ef2c9" />
        </>
      );
    default:
      return null;
  }
}

function Scarf({ main, dark, stripes }: { main: string; dark: string; stripes?: string }) {
  return (
    <>
      <path d="M12 4l4 30q8 4 15 0l-5-30z" fill={dark} />
      <path d="M-33-9Q0 12 33-9q5 8 0 14Q0 26-33 5q-5-6 0-14z" fill={main} />
      {stripes && <path d="M-24-3l-2 11M-9 3l-1 11M8 3l2 11M23-3l3 11M18 24h11" stroke={stripes} strokeWidth="5" />}
    </>
  );
}

/** Neckwear: (0,0) is just under the chin. */
export function Neck({ code }: { code: string }) {
  switch (code) {
    case "1":
      return <Scarf main="#ff4f5e" dark="#d92f43" />;
    case "4":
      return <Scarf main="#1faa59" dark="#15803d" stripes="#fff" />;
    case "2": // Bow tie
      return (
        <>
          <path d="M0 4L-20-7q-5 11 0 22zM0 4L20-7q5 11 0 22z" fill="#7432ee" stroke="#7432ee" strokeWidth="3" strokeLinejoin="round" />
          <circle cy="4" r="5.5" fill="#4b1ba6" />
        </>
      );
    case "3": // Medal
      return (
        <>
          <path d="M-20-6L0 16 20-6" stroke="#e3263a" strokeWidth="7" fill="none" />
          <circle cy="22" r="12" fill="#ffd23f" stroke="#e69a00" strokeWidth="3" />
          <text y="28" textAnchor="middle" fontSize="16" fontWeight="700" fill="#8a5200" fontFamily={DISPLAY}>
            1
          </text>
        </>
      );
    case "5": // Jingle bell
      return (
        <>
          <path d="M-30-6Q0 14 30-6" stroke="#e3263a" strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cy="13" r="9.5" fill="#ffd23f" stroke="#e69a00" strokeWidth="2.5" />
          <path d="M-5 14H5M0 14v5" stroke="#8a5200" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case "6": // Tie
      return (
        <>
          <path d="M-7 0H7l-3 9 6 18-10 10-10-10 6-18z" fill="#1f95f0" stroke="#1f95f0" strokeWidth="2" strokeLinejoin="round" />
          <path d="M-5 19l9-6M-7 27l13-8" stroke="#bfe6ff" strokeWidth="3" />
        </>
      );
    case "7": // Cape clasp (the cape itself hangs behind)
      return (
        <>
          <path d="M-26-6Q0 10 26-6" stroke="#b3142a" strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cy="3" r="6.5" fill="#ffd23f" />
        </>
      );
    case "8": // Gold chain
      return (
        <>
          <path d="M-25-6Q0 34 25-6" stroke="#e69a00" strokeWidth="8" fill="none" strokeDasharray="7 3" />
          <path d="M-25-6Q0 34 25-6" stroke="#ffd23f" strokeWidth="4" fill="none" strokeDasharray="7 3" />
          <circle cy="20" r="9" fill="#ffd23f" stroke="#e69a00" strokeWidth="2.5" />
        </>
      );
    default:
      return null;
  }
}
