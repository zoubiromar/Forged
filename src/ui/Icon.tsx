import type { CSSProperties } from "react";

const PATHS: Record<string, string> = {
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  home: "M4 11l8-7 8 7M6 9.5V20h4.5v-6h3v6H18V9.5",
  gear: "M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 01-1.9 1.1l-.3 2h-3.6l-.3-2a7 7 0 01-1.9-1.1l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 010-3l-1.6-1.2 1.8-3.1 1.9.7a7 7 0 011.9-1.1l.3-2h3.6l.3 2a7 7 0 011.9 1.1l1.9-.7 1.8 3.1-1.6 1.2a7 7 0 010 3z",
  calendar: "M5 6.5h14a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0119 20.5H5A1.5 1.5 0 013.5 19V8A1.5 1.5 0 015 6.5zM3.5 10.5h17M8 4v4M16 4v4",
  bolt: "M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  check: "M5 12.5l4.5 4.5L19 7.5",
  reroll: "M4 12a8 8 0 0113.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 01-13.7 5.6L4 15.5M4 20v-4.5h4.5",
  play: "M8 5.5v13l10.5-6.5L8 5.5z",
  pause: "M8 5v14M16 5v14",
  timer: "M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l2.5 2.5M9.5 2.5h5",
  chevron: "M9 5l7 7-7 7",
  chevronDown: "M5 9l7 7 7-7",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6",
  flame: "M12 21c-4 0-6.5-2.6-6.5-6.3 0-3.6 2.7-5.6 3.6-8.7 2.2 1.4 3 3.6 3 5.3 1-.6 1.8-1.9 1.9-3.3 2.6 2 4.5 4.6 4.5 7 0 3.7-2.6 6-6.5 6z",
  trophy: "M8 4.5h8v4.5a4 4 0 01-8 0V4.5zM8 6.5H4.5a3.5 3.5 0 003.7 4M16 6.5h3.5a3.5 3.5 0 01-3.7 4M12 13v3.5M8.5 20h7M9.5 16.5h5V20h-5z",
  target: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9zM12 12.01V12",
  heart: "M12 20s-7.5-4.4-7.5-10.1A4.2 4.2 0 0112 7.3a4.2 4.2 0 017.5 2.6C19.5 15.6 12 20 12 20z",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5.5M12 7.5v.01",
  search: "M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15zM16 16l5 5",
  download: "M12 4v11M7 10.5l5 5 5-5M5 19.5h14",
  upload: "M12 16V5M7 9.5l5-5 5 5M5 19.5h14",
  sound: "M5 9.5h3l5-4v13l-5-4H5v-5zM16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11",
  mute: "M5 9.5h3l5-4v13l-5-4H5v-5zM17 10l4 4M21 10l-4 4",
  speed: "M12 20a8 8 0 118-8M12 12l4.5-4.5M4 12h1.5M12 4v1.5",
  path: "M4 18c3-8 6 3 8-4s5-4 8-8M4 18h.01M20 6h.01",
  swap: "M7 7h12l-3-3M17 17H5l3 3",
  layers: "M12 3.5l8.5 4.5L12 12.5 3.5 8 12 3.5zM3.5 12L12 16.5 20.5 12M3.5 16L12 20.5 20.5 16",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.8 2.2 2.2.8-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z",
  palette: "M12 21a9 9 0 119-9c0 2-1.6 3-3.2 3H16a2 2 0 00-1.5 3.3A1.6 1.6 0 0112 21zM7.5 12.5h.01M9.5 8h.01M14.5 8h.01",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5a7.5 7.5 0 0115 0",
  dumbbell: "M6.5 7.5v9M17.5 7.5v9M3.5 9.5v5M20.5 9.5v5M6.5 12h11",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  repeat: "M17 2.5l3 3-3 3M4 11.5v-1a5 5 0 015-5h11M7 21.5l-3-3 3-3M20 12.5v1a5 5 0 01-5 5H4",
  stack: "M4 7.5h16M4 12h16M4 16.5h16",
  external: "M14 4h6v6M20 4l-9 9M18 13.5V19a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5.5",
  moon: "M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z",
  skip: "M6 5.5l9 6.5-9 6.5v-13zM18 5.5v13",
  lock: "M6.5 10.5h11a1 1 0 011 1V19a1 1 0 01-1 1h-11a1 1 0 01-1-1v-7.5a1 1 0 011-1zM8.5 10.5V8a3.5 3.5 0 017 0v2.5",
  sun: "M12 16a4 4 0 100-8 4 4 0 000 8zM12 2.5V4M12 20v1.5M4.2 4.2l1.1 1.1M18.7 18.7l1.1 1.1M2.5 12H4M20 12h1.5M4.2 19.8l1.1-1.1M18.7 5.3l1.1-1.1",
  crown: "M4 17.5L3 7.5l5 4 4-6.5 4 6.5 5-4-1 10H4zM4.5 20.5h15",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L12 3.5z",
  shield: "M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3z",
  scale: "M12 4v16M7 20h10M5 7.5h14M5 7.5l-2.5 6a3 3 0 005 0L5 7.5zM19 7.5l-2.5 6a3 3 0 005 0L19 7.5z",
  cloud: "M7 18.5h10.5a4 4 0 00.6-7.96A6 6 0 006.6 9.2 4.7 4.7 0 007 18.5z",
  cloudCheck: "M7 18.5h10.5a4 4 0 00.6-7.96A6 6 0 006.6 9.2 4.7 4.7 0 007 18.5zM9.3 13.6l2 2 3.6-3.7",
  cloudOff: "M7 18.5h10.5a4 4 0 00.6-7.96A6 6 0 006.6 9.2 4.7 4.7 0 007 18.5zM4 3.5l16.5 17",
  eye: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  eyeOff:
    "M3.5 3.5l17 17M10.1 5.7a9.6 9.6 0 011.9-.2c6 0 9.5 6.5 9.5 6.5a16 16 0 01-2.9 3.7M6.3 7.3C3.9 9 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.5 9.5 0 004.4-1.1M9.9 9.9a3 3 0 004.2 4.2",
  mail: "M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM3.5 7l8.5 6.5L20.5 7",
  logout: "M14.5 4.5H18a1.5 1.5 0 011.5 1.5v12a1.5 1.5 0 01-1.5 1.5h-3.5M10 16.5L5.5 12 10 7.5M5.5 12h10",
};

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 22,
  stroke = 1.9,
  className,
  style,
}: {
  name: IconName;
  size?: number;
  stroke?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const filled = name === "play" || name === "bolt" || name === "flame";
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Forge mark: a square-plate dumbbell (like the Eisenlink) tilted inside a glowing diamond. */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="logo-mark">
      <defs>
        <linearGradient id="lm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-hi)" />
          <stop offset="1" stopColor="var(--accent-lo)" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="34" height="34" rx="9" transform="rotate(45 24 24)" fill="url(#lm)" />
      <g transform="rotate(-35 24 24)">
        <rect x="9.5" y="16.5" width="9" height="15" rx="2.2" fill="var(--bg)" />
        <rect x="29.5" y="16.5" width="9" height="15" rx="2.2" fill="var(--bg)" />
        <rect x="18" y="22.2" width="12" height="3.6" rx="1.4" fill="var(--bg)" />
        <circle cx="14" cy="24" r="2.4" fill="var(--accent-hi)" />
        <circle cx="34" cy="24" r="2.4" fill="var(--accent-hi)" />
      </g>
    </svg>
  );
}
