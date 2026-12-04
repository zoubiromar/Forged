type Tick = (now: number) => void;

const subs = new Set<Tick>();
let raf = 0;

function loop(now: number) {
  for (const f of subs) f(now);
  raf = subs.size > 0 ? requestAnimationFrame(loop) : 0;
}

export function subscribe(f: Tick): () => void {
  subs.add(f);
  if (!raf && typeof requestAnimationFrame !== "undefined") raf = requestAnimationFrame(loop);
  return () => {
    subs.delete(f);
  };
}

/**
 * Screenshot/test hook: `?freeze=0.4` (or localStorage "forge:freeze") pins every
 * figure to that fraction of its cycle so captures are deterministic.
 */
export function frozenPhase(): number | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("freeze");
  const raw = fromUrl ?? window.localStorage?.getItem("forge:freeze");
  if (raw === null || raw === undefined || raw === "") return null;
  const v = Number(raw);
  return Number.isFinite(v) ? v : null;
}

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
