import { memo, useEffect, useId, useMemo, useRef } from "react";
import { add, angleOf, len, lerpV, mul, norm, rot, solve, sub, transformSkeleton } from "./body";
import { frozenPhase, prefersReducedMotion, subscribe } from "./clock";
import { Bench, benchBounds, DumbbellShape, Tower, TowerBar, towerBounds, type Bounds } from "./props";
import {
  S,
  anchorPos,
  bandPaths,
  capsule,
  footPath,
  headbandPath,
  highlightGeom,
  highlightsFor,
  joint,
  neckPath,
  torsoPaths,
  type Highlight,
} from "./render";
import { cycleLength, sample } from "./timeline";
import type { AnimSpec, Pose, PropSpec, Skeleton, Vec } from "./types";
import { BODY, RADII } from "./body";
import type { MuscleId } from "../data/muscles";

export type FigureVariant = "thumb" | "card" | "large";

export interface FigureProps {
  anim: AnimSpec;
  primary?: MuscleId[];
  secondary?: MuscleId[];
  variant?: FigureVariant;
  playing?: boolean;
  speed?: number;
  /** Static phase (0..1) used when not playing. */
  phase?: number;
  /** Start offset in seconds so neighbouring thumbnails do not move in lockstep. */
  offset?: number;
  className?: string;
  label?: string;
  onRep?: (rep: number) => void;
  onPhase?: (phase: "hold" | "effort" | "return", effort: number) => void;
}

type DbSpec = Extract<PropSpec, { kind: "db" }>;
type BandSpec = Extract<PropSpec, { kind: "band" }>;

const svgAngleForAxis = (w: Vec): number => (Math.atan2(-w[1], w[0]) * 180) / Math.PI;

export function solveAnim(anim: AnimSpec, pose: Pose): Skeleton {
  const sk = solve(pose, anim.view ?? "side");
  return anim.xf ? transformSkeleton(sk, anim.xf) : sk;
}

function dbTransform(sk: Skeleton, spec: DbSpec): string {
  const look = spec.look ?? "face";
  const extra = spec.angle ?? 0;
  const off = spec.offset ?? [0, 0];
  let center: Vec;
  let rotation: number;
  if (spec.at === "aN" || spec.at === "aF" || spec.at === "both") {
    let grip: Vec;
    let u: Vec;
    if (spec.at === "both") {
      grip = lerpV(sk.gripN, sk.gripF, 0.5);
      u = norm(add(sub(sk.gripN, sk.elbowN), sub(sk.gripF, sk.elbowF)));
    } else {
      grip = spec.at === "aN" ? sk.gripN : sk.gripF;
      const elbow = spec.at === "aN" ? sk.elbowN : sk.elbowF;
      u = norm(sub(grip, elbow));
    }
    const n = rot(u, 90);
    center = add(grip, add(mul(u, off[0]), mul(n, off[1])));
    rotation = look === "face" ? angleOf(u) + extra : svgAngleForAxis(rot(u, 90 + extra));
  } else if (spec.at === "chest") {
    const up = sk.up;
    const fwd: Vec = [up[1], -up[0]];
    const o = spec.offset ?? [21, -17];
    center = add(sk.neck, add(mul(fwd, o[0]), mul(up, o[1])));
    rotation = look === "face" ? angleOf(up) + extra : svgAngleForAxis(rot(up, extra));
  } else if (spec.at === "hips") {
    const lower = norm(sub(sk.mid, sk.hip));
    const fwd: Vec = [lower[1], -lower[0]];
    const o = spec.offset ?? [21, 3];
    center = add(sk.hip, add(mul(fwd, o[0]), mul(lower, o[1])));
    rotation = look === "face" ? angleOf(lower) + extra : svgAngleForAxis(rot(lower, extra));
  } else if (spec.at === "feet") {
    const a = lerpV(sk.ankleN, sk.ankleF, 0.5);
    const shin = norm(sub(sk.ankleN, sk.kneeN));
    center = add(a, add(mul(shin, off[0] || 4), mul(rot(shin, 90), off[1])));
    rotation = look === "face" ? angleOf(shin) + extra : svgAngleForAxis(rot(shin, 90 + extra));
  } else {
    center = spec.pos ?? [0, 9.2];
    rotation = extra;
  }
  return `translate(${center[0].toFixed(2)},${(-center[1]).toFixed(2)}) rotate(${rotation.toFixed(2)})`;
}

function staticBounds(props: PropSpec[] | undefined): Bounds | null {
  let b: Bounds | null = null;
  for (const p of props ?? []) {
    const pb = p.kind === "bench" ? benchBounds(p) : p.kind === "tower" ? towerBounds(p) : null;
    if (!pb) continue;
    b = b
      ? { minX: Math.min(b.minX, pb.minX), maxX: Math.max(b.maxX, pb.maxX), minY: Math.min(b.minY, pb.minY), maxY: Math.max(b.maxY, pb.maxY) }
      : pb;
  }
  return b;
}

const SKEL_POINTS: (keyof Skeleton)[] = [
  "head",
  "neck",
  "mid",
  "hip",
  "elbowN",
  "elbowF",
  "gripN",
  "gripF",
  "kneeN",
  "kneeF",
  "ankleN",
  "ankleF",
  "toeN",
  "toeF",
  "heelN",
  "heelF",
];

/** Square camera that fits the whole loop (and the equipment) with a little air. */
export function fitCamera(anim: AnimSpec, variant: FigureVariant): [number, number, number] {
  if (anim.cam) return [anim.cam[0], anim.cam[1], anim.cam[2]];
  const total = cycleLength(anim.seq);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = 0;
  let maxY = -Infinity;
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const sk = solveAnim(anim, sample(anim, (total * i) / n).pose);
    for (const k of SKEL_POINTS) {
      const p = sk[k] as Vec;
      const r = k === "head" ? BODY.headR + 2 : 9;
      minX = Math.min(minX, p[0] - r);
      maxX = Math.max(maxX, p[0] + r);
      minY = Math.min(minY, p[1] - r);
      maxY = Math.max(maxY, p[1] + r);
    }
  }
  const pb = staticBounds(anim.props);
  if (pb && variant !== "thumb") {
    minX = Math.min(minX, pb.minX);
    maxX = Math.max(maxX, pb.maxX);
    maxY = Math.max(maxY, pb.maxY);
  } else if (pb) {
    // Thumbnails keep the equipment but bias toward the athlete.
    minX = Math.min(minX, pb.minX * 0.6 + minX * 0.4);
    maxX = Math.max(maxX, pb.maxX * 0.6 + maxX * 0.4);
    maxY = Math.max(maxY, Math.min(pb.maxY, maxY + 40));
  }
  if (!anim.floorless) minY = Math.min(minY, -4);
  if (variant === "large") {
    // Leave room for the HUD across the top of the stage.
    const span = maxY - minY;
    minY -= span * 0.05;
    maxY += span * 0.1;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const pad = variant === "thumb" ? 1.08 : variant === "card" ? 1.14 : 1.2;
  const size = Math.max(w * pad, h * pad, variant === "thumb" ? 150 : 205);
  const cx = (minX + maxX) / 2;
  // Keep the floor near the bottom edge so every scene shares a horizon.
  const floorMargin = size * (variant === "thumb" ? 0.06 : variant === "large" ? 0.16 : 0.1);
  const cy = anim.floorless ? (minY + maxY) / 2 : Math.max((minY + maxY) / 2, -floorMargin + size / 2 - 4);
  return [cx, cy, size];
}

function buildTrace(anim: AnimSpec): string {
  if (!anim.trace) return "";
  const total = cycleLength(anim.seq);
  const pts: Vec[] = [];
  const n = 64;
  for (let i = 0; i <= n; i++) {
    pts.push(joint(solveAnim(anim, sample(anim, (total * i) / n).pose), anim.trace));
  }
  return `M${pts.map(S).join("L")}`;
}

interface Refs {
  [k: string]: SVGElement | null;
}

function FigureImpl({
  anim,
  primary = [],
  secondary = [],
  variant = "card",
  playing = true,
  speed = 1,
  phase = 0.42,
  offset = 0,
  className,
  label,
  onRep,
  onPhase,
}: FigureProps) {
  const uid = useId().replace(/[:«»]/g, "");
  const view = anim.view ?? "side";
  const refs = useRef<Refs>({});
  const svgRef = useRef<SVGSVGElement | null>(null);
  const cbRef = useRef({ onRep, onPhase });
  cbRef.current = { onRep, onPhase };

  const cam = useMemo(() => fitCamera(anim, variant), [anim, variant]);
  const trace = useMemo(() => (variant === "large" ? buildTrace(anim) : ""), [anim, variant]);
  const dbs = useMemo(() => (anim.props ?? []).filter((p): p is DbSpec => p.kind === "db"), [anim]);
  const bands = useMemo(() => (anim.props ?? []).filter((p): p is BandSpec => p.kind === "band"), [anim]);
  const benches = useMemo(() => (anim.props ?? []).filter((p) => p.kind === "bench"), [anim]);
  const towers = useMemo(() => (anim.props ?? []).filter((p) => p.kind === "tower"), [anim]);

  const highlights = useMemo(() => {
    const list: { h: Highlight; tier: "p" | "s"; key: string }[] = [];
    const seen = new Set<string>();
    const push = (m: MuscleId, tier: "p" | "s") => {
      highlightsFor(m, view).forEach((h, i) => {
        const key = `${m}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        list.push({ h, tier, key });
      });
    };
    primary.forEach((m) => push(m, "p"));
    secondary.filter((m) => !primary.includes(m)).forEach((m) => push(m, "s"));
    return list;
  }, [primary, secondary, view]);

  const groupFor = (seg: string): "far" | "body" | "near" => {
    if (seg === "torsoU" || seg === "torsoL") return "body";
    if (view === "front") return "near";
    return seg.endsWith("F") ? "far" : "near";
  };

  useEffect(() => {
    const r = refs.current;
    const set = (k: string, d: string) => {
      const el = r[k];
      if (el) el.setAttribute("d", d);
    };
    let lastRep = -1;
    let lastPhase = "";
    const draw = (t: number) => {
      const s = sample(anim, t);
      const sk = solveAnim(anim, s.pose);
      set("thighF", capsule(sk.hipF, sk.kneeF, RADII.thigh[0], RADII.thigh[1]));
      set("shinF", capsule(sk.kneeF, sk.ankleF, RADII.shin[0], RADII.shin[1]));
      set("footF", footPath(sk, "F"));
      set("armF", capsule(sk.shoulderF, sk.elbowF, RADII.upperArm[0], RADII.upperArm[1]));
      set("foreF", capsule(sk.elbowF, sk.gripF, RADII.forearm[0], RADII.forearm[1]));
      set("thighN", capsule(sk.hipN, sk.kneeN, RADII.thigh[0], RADII.thigh[1]));
      set("shinN", capsule(sk.kneeN, sk.ankleN, RADII.shin[0], RADII.shin[1]));
      set("footN", footPath(sk, "N"));
      set("armN", capsule(sk.shoulderN, sk.elbowN, RADII.upperArm[0], RADII.upperArm[1]));
      set("foreN", capsule(sk.elbowN, sk.gripN, RADII.forearm[0], RADII.forearm[1]));
      const torso = torsoPaths(sk);
      set("torsoL", torso.lower);
      set("torsoU", torso.upper);
      set("neck", neckPath(sk));
      set("band", headbandPath(sk));
      const head = r.head;
      if (head) {
        head.setAttribute("cx", sk.head[0].toFixed(2));
        head.setAttribute("cy", (-sk.head[1]).toFixed(2));
      }
      for (const side of ["N", "F"] as const) {
        const fist = r[`fist${side}`];
        const g = side === "N" ? sk.gripN : sk.gripF;
        if (fist) {
          fist.setAttribute("cx", g[0].toFixed(2));
          fist.setAttribute("cy", (-g[1]).toFixed(2));
        }
      }
      highlights.forEach(({ h, key }) => {
        const el = r[`hl-${key}`];
        if (!el) return;
        const g = highlightGeom(sk, h);
        el.setAttribute("cx", g.cx.toFixed(2));
        el.setAttribute("cy", g.cy.toFixed(2));
        el.setAttribute("rx", g.rx.toFixed(2));
        el.setAttribute("ry", g.ry.toFixed(2));
        el.setAttribute("transform", `rotate(${g.rot.toFixed(2)} ${g.cx.toFixed(2)} ${g.cy.toFixed(2)})`);
      });
      const glowP = 0.38 + 0.62 * s.effort;
      const glowS = 0.18 + 0.32 * s.effort;
      for (const grp of ["far", "body", "near"]) {
        const p = r[`hlp-${grp}`];
        if (p) (p as SVGGElement).style.opacity = String(grp === "far" ? glowP * 0.7 : glowP);
        const q = r[`hls-${grp}`];
        if (q) (q as SVGGElement).style.opacity = String(grp === "far" ? glowS * 0.7 : glowS);
      }
      dbs.forEach((spec, i) => {
        const el = r[`db-${i}`];
        if (el) el.setAttribute("transform", dbTransform(sk, spec));
      });
      bands.forEach((spec, i) => {
        const bp = bandPaths(sk, spec.a, spec.b);
        set(`bandw-${i}`, bp.wraps);
        set(`bands-${i}`, bp.strand);
        const strand = r[`bands-${i}`];
        if (strand) {
          const base = spec.type === "fabric" ? 4.6 : 2.8;
          const w = Math.max(base * 0.55, base * (1 - Math.max(0, bp.stretch - 18) / 140));
          strand.setAttribute("stroke-width", w.toFixed(2));
        }
      });
      if (anim.trace) {
        const dot = r.traceDot;
        const p = joint(sk, anim.trace);
        if (dot) {
          dot.setAttribute("cx", p[0].toFixed(2));
          dot.setAttribute("cy", (-p[1]).toFixed(2));
        }
      }
      const shadow = r.shadow;
      if (shadow) {
        const xs = [sk.ankleN[0], sk.ankleF[0], sk.hip[0], sk.head[0]];
        const lo = Math.min(...xs);
        const hi = Math.max(...xs);
        const lift = Math.max(0, Math.min(sk.ankleN[1], sk.ankleF[1]) - 8);
        shadow.setAttribute("cx", ((lo + hi) / 2).toFixed(2));
        shadow.setAttribute("rx", Math.max(14, (hi - lo) / 2 + 12 - lift * 0.1).toFixed(2));
        (shadow as SVGEllipseElement).style.opacity = String(Math.max(0.15, 0.55 - lift / 200));
      }
      const floorGlow = r.floorGlow;
      if (floorGlow) (floorGlow as SVGElement).style.opacity = String(0.25 + 0.6 * s.effort);
      if (s.rep !== lastRep) {
        if (lastRep >= 0) cbRef.current.onRep?.(s.rep);
        lastRep = s.rep;
      }
      if (s.phase !== lastPhase) {
        lastPhase = s.phase;
        cbRef.current.onPhase?.(s.phase, s.effort);
      }
    };

    const total = cycleLength(anim.seq) || 1;
    const frozen = frozenPhase();
    const reduce = prefersReducedMotion() && variant !== "large";
    if (frozen !== null || !playing || reduce) {
      draw((frozen ?? phase) * total);
      return;
    }

    let visible = true;
    const el = svgRef.current;
    let io: IntersectionObserver | undefined;
    if (el && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting);
      });
      io.observe(el);
    }
    let start = -1;
    let last = 0;
    const minDt = variant === "thumb" ? 1000 / 30 : 0;
    draw(offset);
    const unsub = subscribe((now) => {
      if (start < 0) start = now;
      if (!visible || document.hidden) return;
      if (now - last < minDt) return;
      last = now;
      draw(offset + ((now - start) / 1000) * speed);
    });
    return () => {
      unsub();
      io?.disconnect();
    };
  }, [anim, view, highlights, dbs, bands, playing, speed, phase, offset, variant]);

  const reg = (k: string) => (el: SVGElement | null) => {
    refs.current[k] = el;
  };

  const viewBox = `${(cam[0] - cam[2] / 2).toFixed(2)} ${(-(cam[1] + cam[2] / 2)).toFixed(2)} ${cam[2].toFixed(2)} ${cam[2].toFixed(2)}`;
  const mirror = anim.mirror ? `translate(${(2 * cam[0]).toFixed(2)},0) scale(-1,1)` : undefined;
  const large = variant === "large";
  const stage = variant !== "thumb";
  const floor = stage && !anim.floorless;

  const hlGroup = (grp: "far" | "body" | "near") => (
    <>
      <g ref={reg(`hls-${grp}`)} className="fig-hl fig-hl--s">
        {highlights
          .filter((x) => x.tier === "s" && groupFor(x.h.seg) === grp)
          .map((x) => (
            <ellipse key={x.key} ref={reg(`hl-${x.key}`)} />
          ))}
      </g>
      <g ref={reg(`hlp-${grp}`)} className="fig-hl fig-hl--p" filter={large ? `url(#glow-${uid})` : undefined}>
        {highlights
          .filter((x) => x.tier === "p" && groupFor(x.h.seg) === grp)
          .map((x) => (
            <ellipse key={x.key} ref={reg(`hl-${x.key}`)} />
          ))}
      </g>
    </>
  );

  const dbAt = (where: DbSpec["at"][]) =>
    dbs.map((spec, i) =>
      where.includes(spec.at) ? (
        <g key={`db-${i}`} ref={reg(`db-${i}`)} className="fig-db">
          <DumbbellShape look={spec.look ?? "face"} />
        </g>
      ) : null,
    );

  const front = view === "front";
  const span = cam[2];
  const floorY = 0;

  return (
    <svg
      ref={svgRef}
      className={`fig fig--${variant} ${className ?? ""}`}
      viewBox={viewBox}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      {stage && (
        <defs>
          <radialGradient id={`spot-${uid}`} cx="50%" cy="58%" r="55%">
            <stop offset="0%" className="fig-spot-a" />
            <stop offset="100%" className="fig-spot-b" />
          </radialGradient>
          <linearGradient id={`floor-${uid}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" className="fig-floor-0" />
            <stop offset="50%" className="fig-floor-1" />
            <stop offset="100%" className="fig-floor-0" />
          </linearGradient>
          {large && (
            <filter id={`glow-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="1.6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>
      )}
      {stage && (
        <rect
          x={cam[0] - span / 2}
          y={-(cam[1] + span / 2)}
          width={span}
          height={span}
          fill={`url(#spot-${uid})`}
          className="fig-stage"
        />
      )}
      {large && (
        <g className="fig-grid">
          {Array.from({ length: 9 }, (_, i) => {
            const gx = cam[0] - span / 2 + (span / 8) * i;
            return <line key={i} x1={gx} x2={gx} y1={-(cam[1] + span / 2)} y2={floorY} />;
          })}
        </g>
      )}
      <g transform={mirror}>
        {floor && (
          <>
            <line
              className="fig-floor"
              x1={cam[0] - span}
              x2={cam[0] + span}
              y1={floorY}
              y2={floorY}
              stroke={`url(#floor-${uid})`}
            />
            <ellipse ref={reg("shadow")} className="fig-shadow" cx={0} cy={1.5} rx={30} ry={3.2} />
            <line
              ref={reg("floorGlow")}
              className="fig-floor-glow"
              x1={cam[0] - span * 0.22}
              x2={cam[0] + span * 0.22}
              y1={floorY + 0.4}
              y2={floorY + 0.4}
            />
          </>
        )}
        {towers.map((p, i) => (p.kind === "tower" ? <Tower key={`t${i}`} spec={p} /> : null))}
        {trace && <path className="fig-trace" d={trace} />}
        <g className={front ? "fig-limb fig-limb--front-far" : "fig-limb fig-limb--far"}>
          <path ref={reg("thighF")} />
          <path ref={reg("shinF")} />
          <path ref={reg("footF")} />
          {!front && (
            <>
              <path ref={reg("armF")} />
              <path ref={reg("foreF")} />
              <circle ref={reg("fistF")} r={RADII.fist} />
            </>
          )}
          {hlGroup("far")}
        </g>
        {!front && dbAt(["aF"])}
        {dbAt(["feet"])}
        {benches.map((p, i) => (p.kind === "bench" ? <Bench key={`b${i}`} spec={p} /> : null))}
        {dbAt(["floor"])}
        <g className="fig-body">
          <path ref={reg("torsoL")} />
          <path ref={reg("torsoU")} />
          <path ref={reg("neck")} />
          <circle ref={reg("head")} r={BODY.headR} />
          <path ref={reg("band")} className="fig-headband" />
          {hlGroup("body")}
        </g>
        <g className="fig-limb fig-limb--near">
          <path ref={reg("thighN")} />
          <path ref={reg("shinN")} />
          <path ref={reg("footN")} />
        </g>
        {bands.map((b, i) => (
          <g key={`band-${i}`} className={`fig-band fig-band--${b.type}`}>
            <path ref={reg(`bands-${i}`)} />
            <path ref={reg(`bandw-${i}`)} className="fig-band-wrap" />
          </g>
        ))}
        {dbAt(["chest", "hips"])}
        <g className="fig-limb fig-limb--near">
          {front && (
            <>
              <path ref={reg("armF")} />
              <path ref={reg("foreF")} />
              <circle ref={reg("fistF")} r={RADII.fist} />
            </>
          )}
          <path ref={reg("armN")} />
          <path ref={reg("foreN")} />
          <circle ref={reg("fistN")} r={RADII.fist} />
          {hlGroup("near")}
        </g>
        {dbAt(front ? ["aN", "aF", "both"] : ["aN", "both"])}
        {towers.map((p, i) => (p.kind === "tower" ? <TowerBar key={`tb${i}`} spec={p} /> : null))}
        {large && anim.trace && <circle ref={reg("traceDot")} className="fig-trace-dot" r={2.6} />}
      </g>
    </svg>
  );
}

export const Figure = memo(FigureImpl);

/** Utility for tests: world-space joint positions at a cycle fraction. */
export function skeletonAt(anim: AnimSpec, fraction: number): Skeleton {
  return solveAnim(anim, sample(anim, cycleLength(anim.seq) * fraction).pose);
}

export { anchorPos, len };
