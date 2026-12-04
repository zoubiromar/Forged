export type ThemeId = "crimson" | "daylight" | "obsidian" | "ember" | "glacier" | "venom" | "royal" | "champion" | "sakura" | "mono";

export interface Theme {
  id: ThemeId;
  name: string;
  tagline: string;
  light?: boolean;
  vars: Record<string, string>;
}

interface Palette {
  bg: string;
  bg2: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  text2: string;
  text3: string;
  accent: string;
  accentHi: string;
  accentLo: string;
  accentDeep: string;
  accentInk: string;
  glowRgb: string;
  figNear: string;
  figFar: string;
  figTorso: string;
  equip: string;
  equipHi: string;
  pad: string;
  stage: string;
  light?: boolean;
}

function build(p: Palette): Record<string, string> {
  const line = p.light ? "rgba(20,12,14,0.09)" : "rgba(255,255,255,0.075)";
  const line2 = p.light ? "rgba(20,12,14,0.16)" : "rgba(255,255,255,0.14)";
  return {
    "--bg": p.bg,
    "--bg-2": p.bg2,
    "--surface": p.surface,
    "--surface-2": p.surface2,
    "--surface-3": p.surface3,
    "--line": line,
    "--line-2": line2,
    "--text": p.text,
    "--text-2": p.text2,
    "--text-3": p.text3,
    "--accent": p.accent,
    "--accent-hi": p.accentHi,
    "--accent-lo": p.accentLo,
    "--accent-deep": p.accentDeep,
    "--accent-ink": p.accentInk,
    "--glow": `rgba(${p.glowRgb},0.55)`,
    "--glow-soft": `rgba(${p.glowRgb},0.22)`,
    "--glow-faint": `rgba(${p.glowRgb},0.10)`,
    "--fig-near": p.figNear,
    "--fig-far": p.figFar,
    "--fig-torso": p.figTorso,
    "--fig-cut": p.stage,
    "--equip": p.equip,
    "--equip-hi": p.equipHi,
    "--pad": p.pad,
    "--trim": p.accent,
    "--foam": p.light ? "#3b3436" : "#221d1f",
    "--foam-hi": p.light ? "#5b5255" : "#3a3235",
    "--cap": p.light ? "#2a2426" : "#0d0b0c",
    "--stage": p.stage,
    "--stage-spot": p.light ? `rgba(${p.glowRgb},0.10)` : `rgba(${p.glowRgb},0.16)`,
    "--floor": p.light ? "rgba(20,12,14,0.28)" : "rgba(255,255,255,0.22)",
    "--grid": p.light ? "rgba(20,12,14,0.045)" : "rgba(255,255,255,0.035)",
    "--db": p.light ? "#26201f" : "#1b1718",
    "--db-edge": p.light ? "#4c4446" : "#3d3437",
    "--db-face": p.light ? "#d9d3d4" : "#cfc8ca",
    "--db-handle": p.light ? "#5b5355" : "#5a5154",
    "--band": p.accentHi,
    "--band-fabric": p.accent,
    "--muscle-base": p.light ? "#e6dfde" : "#262022",
    "--muscle-edge": p.light ? "rgba(20,12,14,0.10)" : "rgba(255,255,255,0.06)",
    "--muscle-ready": p.light ? "#cfc6c5" : "#3d3437",
    "--heat-1": p.light ? mix(p.accentHi, "#ffffff", 0.55) : p.accentDeep,
    "--heat-2": p.accentLo,
    "--heat-3": p.accent,
    "--meta": p.bg,
  };
}

/** Cheap hex mix used for light-theme heat tints. */
function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

export const THEMES: Theme[] = [
  {
    id: "crimson",
    name: "Crimson",
    tagline: "Red, black & white. The original.",
    vars: build({
      bg: "#0b090a",
      bg2: "#110d0e",
      surface: "#171214",
      surface2: "#1f191b",
      surface3: "#2a2225",
      text: "#f8f4f4",
      text2: "#cdc3c5",
      text3: "#8d8285",
      accent: "#e8132e",
      accentHi: "#ff4a5e",
      accentLo: "#a40d20",
      accentDeep: "#3d0710",
      accentInk: "#ffffff",
      glowRgb: "232,19,46",
      figNear: "#f4efef",
      figFar: "#9a8f92",
      figTorso: "#ebe4e5",
      equip: "#2e2629",
      equipHi: "#4b4145",
      pad: "#151012",
      stage: "#120d0f",
    }),
  },
  {
    id: "daylight",
    name: "Daylight",
    tagline: "Crisp white paper, black ink, red fire.",
    light: true,
    vars: build({
      bg: "#f5f1f0",
      bg2: "#fbf9f8",
      surface: "#ffffff",
      surface2: "#f3eeec",
      surface3: "#e8e0de",
      text: "#140f11",
      text2: "#4a4144",
      text3: "#847a7d",
      accent: "#d70f29",
      accentHi: "#f0384f",
      accentLo: "#9c0b1d",
      accentDeep: "#fde2e5",
      accentInk: "#ffffff",
      glowRgb: "215,15,41",
      figNear: "#1b1517",
      figFar: "#8e8487",
      figTorso: "#2a2225",
      equip: "#4a4144",
      equipHi: "#7b7174",
      pad: "#1c1719",
      stage: "#ffffff",
      light: true,
    }),
  },
  {
    id: "obsidian",
    name: "Oxblood",
    tagline: "Deep wine reds for late-night sessions.",
    vars: build({
      bg: "#0d0507",
      bg2: "#14080b",
      surface: "#1c0c10",
      surface2: "#251015",
      surface3: "#31161c",
      text: "#fbeff1",
      text2: "#dcbcc2",
      text3: "#9a7980",
      accent: "#c2183a",
      accentHi: "#f0476a",
      accentLo: "#8a0f28",
      accentDeep: "#3a0915",
      accentInk: "#ffffff",
      glowRgb: "194,24,58",
      figNear: "#f6e6e9",
      figFar: "#9b7b82",
      figTorso: "#ecd9dd",
      equip: "#331a20",
      equipHi: "#553038",
      pad: "#180a0d",
      stage: "#14070a",
    }),
  },
  {
    id: "ember",
    name: "Ember",
    tagline: "Molten orange over charcoal.",
    vars: build({
      bg: "#0c0907",
      bg2: "#120d0a",
      surface: "#18120e",
      surface2: "#211912",
      surface3: "#2c2118",
      text: "#fbf5ef",
      text2: "#d8c8b8",
      text3: "#938270",
      accent: "#ff6a13",
      accentHi: "#ff9a4a",
      accentLo: "#c2470a",
      accentDeep: "#3d1805",
      accentInk: "#1a0b02",
      glowRgb: "255,106,19",
      figNear: "#f7efe7",
      figFar: "#9d8e80",
      figTorso: "#eee3d8",
      equip: "#2f2620",
      equipHi: "#4d4036",
      pad: "#16110d",
      stage: "#120d0a",
    }),
  },
  {
    id: "glacier",
    name: "Glacier",
    tagline: "Ice blue on midnight navy.",
    vars: build({
      bg: "#060a10",
      bg2: "#0a1119",
      surface: "#0e1722",
      surface2: "#13202e",
      surface3: "#1a2b3c",
      text: "#eef7fc",
      text2: "#b7cad8",
      text3: "#6f8798",
      accent: "#2fb8f5",
      accentHi: "#7dd6ff",
      accentLo: "#0f7fb8",
      accentDeep: "#072a40",
      accentInk: "#03141f",
      glowRgb: "47,184,245",
      figNear: "#edf6fb",
      figFar: "#7f95a5",
      figTorso: "#dfeaf2",
      equip: "#1d2a37",
      equipHi: "#34485b",
      pad: "#0b131c",
      stage: "#08101a",
    }),
  },
  {
    id: "venom",
    name: "Venom",
    tagline: "Toxic green, pitch black.",
    vars: build({
      bg: "#060806",
      bg2: "#0a0d0a",
      surface: "#0f140f",
      surface2: "#151c15",
      surface3: "#1d271c",
      text: "#f0fbec",
      text2: "#bfd3b8",
      text3: "#768a70",
      accent: "#6cf22c",
      accentHi: "#a8ff74",
      accentLo: "#3d9e12",
      accentDeep: "#142f08",
      accentInk: "#071203",
      glowRgb: "108,242,44",
      figNear: "#eefae9",
      figFar: "#7f937a",
      figTorso: "#e0eedb",
      equip: "#1d261c",
      equipHi: "#344333",
      pad: "#0c110c",
      stage: "#090c09",
    }),
  },
  {
    id: "royal",
    name: "Royal",
    tagline: "Electric violet on deep indigo.",
    vars: build({
      bg: "#0a0812",
      bg2: "#0f0c1a",
      surface: "#151124",
      surface2: "#1c1730",
      surface3: "#261f3f",
      text: "#f4f1ff",
      text2: "#c8c0e6",
      text3: "#8077a3",
      accent: "#8f5cff",
      accentHi: "#b99bff",
      accentLo: "#6430db",
      accentDeep: "#25144f",
      accentInk: "#ffffff",
      glowRgb: "143,92,255",
      figNear: "#f3f0ff",
      figFar: "#8a82ab",
      figTorso: "#e4def8",
      equip: "#241e38",
      equipHi: "#3e3460",
      pad: "#120e1e",
      stage: "#0e0b18",
    }),
  },
  {
    id: "champion",
    name: "Champion",
    tagline: "Gold medal on black velvet.",
    vars: build({
      bg: "#0a0906",
      bg2: "#100e09",
      surface: "#16130d",
      surface2: "#1e1a11",
      surface3: "#292317",
      text: "#fbf8ee",
      text2: "#d9d0b4",
      text3: "#958b6d",
      accent: "#f2b705",
      accentHi: "#ffd75c",
      accentLo: "#a87e00",
      accentDeep: "#3a2c00",
      accentInk: "#191300",
      glowRgb: "242,183,5",
      figNear: "#fbf6e8",
      figFar: "#9c937a",
      figTorso: "#efe7d1",
      equip: "#2a251a",
      equipHi: "#463e2b",
      pad: "#13110b",
      stage: "#0f0d08",
    }),
  },
  {
    id: "sakura",
    name: "Sakura",
    tagline: "Hot pink bloom on dark plum.",
    vars: build({
      bg: "#0f0a0d",
      bg2: "#150e12",
      surface: "#1c1218",
      surface2: "#251820",
      surface3: "#31202b",
      text: "#fff2f8",
      text2: "#e2c3d3",
      text3: "#9c7b8c",
      accent: "#ff4f9a",
      accentHi: "#ff94c4",
      accentLo: "#c2266a",
      accentDeep: "#45112b",
      accentInk: "#ffffff",
      glowRgb: "255,79,154",
      figNear: "#fff0f6",
      figFar: "#a28392",
      figTorso: "#f5dde9",
      equip: "#2f2029",
      equipHi: "#4d3543",
      pad: "#170e13",
      stage: "#140c10",
    }),
  },
  {
    id: "mono",
    name: "Mono",
    tagline: "Pure graphite. Zero distraction.",
    vars: build({
      bg: "#0a0a0a",
      bg2: "#101010",
      surface: "#161616",
      surface2: "#1e1e1e",
      surface3: "#282828",
      text: "#f5f5f5",
      text2: "#c4c4c4",
      text3: "#808080",
      accent: "#f0f0f0",
      accentHi: "#ffffff",
      accentLo: "#9a9a9a",
      accentDeep: "#2e2e2e",
      accentInk: "#0a0a0a",
      glowRgb: "240,240,240",
      figNear: "#d8d8d8",
      figFar: "#6e6e6e",
      figTorso: "#c8c8c8",
      equip: "#2a2a2a",
      equipHi: "#474747",
      pad: "#121212",
      stage: "#0f0f0f",
    }),
  },
];

export const THEME_MAP = Object.fromEntries(THEMES.map((t) => [t.id, t])) as Record<ThemeId, Theme>;

export function applyTheme(id: ThemeId) {
  const theme = THEME_MAP[id] ?? THEMES[0];
  const root = document.documentElement;
  for (const [k, v] of Object.entries(theme.vars)) root.style.setProperty(k, v);
  root.dataset.theme = theme.id;
  root.style.colorScheme = theme.light ? "light" : "dark";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.vars["--meta"]);
}

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

/**
 * Apply a theme with a circular reveal from `origin` (screen coordinates) where the browser supports
 * view transitions. `commit` runs inside the transition so React state lands in the same snapshot.
 */
export function revealTheme(id: ThemeId, origin: { x: number; y: number } | null, commit: () => void) {
  const doc = document as ViewTransitionDoc;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduced || !origin) {
    applyTheme(id);
    commit();
    return;
  }
  const t = doc.startViewTransition(() => {
    applyTheme(id);
    commit();
  });
  const r = Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y));
  void t.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
      { duration: 700, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  });
}
