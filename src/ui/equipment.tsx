import type { EquipmentId } from "../data/types";

export const EQUIPMENT_INFO: Record<EquipmentId, { name: string; short: string; detail: string }> = {
  bench: { name: "Yoleo Adjustable Bench", short: "Bench", detail: "7 back positions (incline · flat · decline), 4 seat, 3 leg-holder positions" },
  dumbbell: { name: "Eisenlink Adjustable Dumbbell", short: "Dumbbell", detail: "Single dumbbell: 10, 15, 20 … 50 lb (5 lb steps)" },
  tower: { name: "RELIFE Power Tower", short: "Tower", detail: "Pull-up bar, dip handles, knee-raise pads, push-up grips" },
  miniband: { name: "Gritin Mini Loop Bands", short: "Mini bands", detail: "5 latex loops, 30 cm: green Light → blue → yellow → red → black XX-Heavy" },
  hipband: { name: "Polygon Fabric Hip Bands", short: "Hip bands", detail: "3 fabric loops: Light 14–25 · Medium 25–35 · Heavy 40–50 lb" },
};

/** Tiny drawn equipment glyphs that echo the in-scene props. */
export function EquipmentGlyph({ id, size = 18 }: { id: EquipmentId | "bodyweight"; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (id) {
    case "bench":
      return (
        <svg {...common}>
          <path d="M3 12.5h10.5l6-4.5" />
          <path d="M6.5 12.5V19M11.5 12.5V19M4.5 19h9" />
          <circle cx="18.5" cy="17" r="1.8" />
        </svg>
      );
    case "dumbbell":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="5" height="10" rx="1.4" />
          <rect x="16" y="7" width="5" height="10" rx="1.4" />
          <path d="M8 12h8" />
        </svg>
      );
    case "tower":
      return (
        <svg {...common}>
          <path d="M6 21V3.5M18 21V3.5M4 3.5h16M6 12h4.5M18 12h-4.5M3.5 21h17" />
        </svg>
      );
    case "miniband":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="12" rx="8.5" ry="4.5" />
          <ellipse cx="12" cy="12" rx="5.5" ry="2.2" />
        </svg>
      );
    case "hipband":
      return (
        <svg {...common}>
          <path d="M4 9.5c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5v5c0 2-3.6 3.5-8 3.5s-8-1.5-8-3.5v-5z" />
          <path d="M4 9.5c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="5" r="2.2" />
          <path d="M12 7.5V14M7 10.5l5-1.5 5 1.5M12 14l-3.5 6M12 14l3.5 6" />
        </svg>
      );
  }
}

export const MINI_BAND_LEVELS = ["Light", "Medium", "Heavy", "X-Heavy", "XX-Heavy"];
/** Gritin's colour code, lightest to heaviest. */
export const MINI_BAND_COLOURS = ["green", "blue", "yellow", "red", "black"];
export const FABRIC_BAND_LEVELS = ["Light", "Medium", "Heavy"];
/** Polygon's rated tension per band. */
export const FABRIC_BAND_TENSION = ["14–25 lb", "25–35 lb", "40–50 lb"];

export function bandName(type: "mini" | "fabric", level: number): { level: string; hint: string; product: string } {
  const i = Math.min(Math.max(level, 1), type === "mini" ? 5 : 3) - 1;
  return type === "mini"
    ? { level: MINI_BAND_LEVELS[i], hint: MINI_BAND_COLOURS[i], product: "Gritin mini loop" }
    : { level: FABRIC_BAND_LEVELS[i], hint: FABRIC_BAND_TENSION[i], product: "Polygon hip band" };
}

export function BandDots({ type, level }: { type: "mini" | "fabric"; level: number }) {
  const total = type === "mini" ? 5 : 3;
  return (
    <span
      className="band-dots"
      title={`${bandName(type, level).level} (${bandName(type, level).hint}) ${type === "mini" ? "mini loop" : "hip band"}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < level ? "on" : ""} />
      ))}
    </span>
  );
}
