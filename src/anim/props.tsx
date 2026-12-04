import type { ReactNode } from "react";
import { add, dir, mul, rot } from "./body";
import { S } from "./render";
import type { PropSpec, Vec } from "./types";

const poly = (pts: Vec[]): string => `M${pts.map(S).join("L")}Z`;

/** Rectangle from a start point along a direction with thickness hanging to one side. */
function slab(start: Vec, d: Vec, length: number, thick: number, down: Vec): string {
  const end = add(start, mul(d, length));
  return poly([start, end, add(end, mul(down, thick)), add(start, mul(down, thick))]);
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function benchGeometry(spec: Extract<PropSpec, { kind: "bench" }>) {
  const f = spec.flip ? -1 : 1;
  const x = spec.x;
  const hinge: Vec = [x, 45];
  const seatDeg = spec.seat ?? 0;
  const seatDir: Vec = [f * Math.cos((seatDeg * Math.PI) / 180), Math.sin((seatDeg * Math.PI) / 180)];
  const seatDown: Vec = f > 0 ? rot(seatDir, -90) : rot(seatDir, 90);
  const backRad = (spec.back * Math.PI) / 180;
  const backDir: Vec = [-f * Math.cos(backRad), Math.sin(backRad)];
  const backDown: Vec = f > 0 ? rot(backDir, 90) : rot(backDir, -90);
  const backLen = 74;
  const seatLen = 36;
  const backEnd = add(hinge, mul(backDir, backLen));
  const strutTop = add(add(hinge, mul(backDir, backLen * 0.42)), mul(backDown, 6.5));
  return { f, x, hinge, seatDir, seatDown, backDir, backDown, backLen, seatLen, backEnd, strutTop };
}

function BenchEnd({ x }: { x: number }) {
  return (
    <g className="prop prop-bench">
      <rect className="p-cap" x={x - 27} y={-8} width={54} height={8} rx={3} />
      <rect className="p-frame" x={x - 25} y={-9} width={50} height={5} rx={2} />
      <rect className="p-frame" x={x - 3.2} y={-38} width={6.4} height={30} />
      <path className="p-frame-line" d={`M${S([x - 14, 10])}L${S([x, 30])}L${S([x + 14, 10])}`} strokeWidth={3.4} fill="none" />
      <rect className="p-pad" x={x - 16} y={-45} width={32} height={7.5} rx={3} strokeWidth={1.2} />
      <path className="p-trim" d={`M${S([x - 14.5, 44.6])}L${S([x + 14.5, 44.6])}`} strokeWidth={1.1} />
    </g>
  );
}

function BenchTop({ x, y }: { x: number; y: number }) {
  return (
    <g className="prop prop-bench">
      <rect className="p-foam" x={x + 39} y={-(y + 19)} width={7} height={12} rx={3} />
      <rect className="p-foam" x={x + 39} y={-(y - 7)} width={7} height={12} rx={3} />
      <rect className="p-frame" x={x + 36} y={-(y + 2)} width={8} height={4} rx={1} />
      <rect className="p-pad" x={x - 76} y={-(y + 16)} width={75} height={32} rx={7} strokeWidth={1.2} />
      <rect className="p-pad" x={x + 0.5} y={-(y + 16)} width={36} height={32} rx={7} strokeWidth={1.2} />
      <rect className="p-trim" x={x - 74.5} y={-(y + 14.5)} width={72} height={29} rx={6} fill="none" strokeWidth={0.9} />
      <rect className="p-trim" x={x + 2} y={-(y + 14.5)} width={33} height={29} rx={6} fill="none" strokeWidth={0.9} />
      {[0, 1, 2].map((i) => (
        <line key={i} className="p-stripe" x1={x - 60 + i * 5} x2={x - 60 + i * 5} y1={-(y + 13)} y2={-(y - 13)} strokeWidth={1.4} />
      ))}
    </g>
  );
}

export function Bench({ spec }: { spec: Extract<PropSpec, { kind: "bench" }> }) {
  if (spec.look === "end") return <BenchEnd x={spec.x} />;
  if (spec.look === "top") return <BenchTop x={spec.x} y={spec.y ?? 0} />;
  const g = benchGeometry(spec);
  const { f, x } = g;
  const rail = poly([
    [x - f * 58, 4],
    [x + f * 44, 4],
    [x + f * 44, 9],
    [x - f * 58, 9],
  ]);
  const post = slab([x + f * 2, 9], [0, 1], 29.5, 5.5, [f, 0]);
  const strut = `M${S([x - f * 30, 8])}L${S(g.strutTop)}`;
  const ladder = Array.from({ length: 5 }, (_, i) => {
    const lx = x - f * (46 - i * 5.2);
    return `M${S([lx, 9])}L${S([lx + f * 2.2, 12.5])}L${S([lx + f * 4.4, 9])}`;
  }).join("");
  const seat = slab(g.hinge, g.seatDir, g.seatLen, 7, g.seatDown);
  const back = slab(add(g.hinge, mul(g.backDir, 1.2)), g.backDir, g.backLen, 7, g.backDown);
  const seatTop = `M${S(g.hinge)}L${S(add(g.hinge, mul(g.seatDir, g.seatLen)))}`;
  const backTop = `M${S(add(g.hinge, mul(g.backDir, 1.2)))}L${S(g.backEnd)}`;
  const seatBot = `M${S(add(g.hinge, mul(g.seatDown, 7)))}L${S(add(add(g.hinge, mul(g.seatDir, g.seatLen)), mul(g.seatDown, 7)))}`;
  const backBot = `M${S(add(g.hinge, mul(g.backDown, 7)))}L${S(add(g.backEnd, mul(g.backDown, 7)))}`;
  const legArm = `M${S([x + f * 24, 8])}L${S([x + f * 37, 24])}`;
  return (
    <g className="prop prop-bench">
      <rect className="p-cap" x={Math.min(x - f * 61, x - f * 51)} y={-8} width={10} height={8} rx={2} />
      <rect className="p-cap" x={Math.min(x + f * 39, x + f * 49)} y={-8} width={10} height={8} rx={2} />
      <path className="p-frame" d={rail} />
      <path className="p-frame-hi" d={ladder} strokeWidth={1.6} fill="none" />
      <path className="p-frame-line" d={strut} strokeWidth={4.4} strokeLinecap="round" />
      <path className="p-frame" d={post} />
      {spec.rollers !== false && (
        <g>
          <path className="p-frame-line" d={legArm} strokeWidth={4} strokeLinecap="round" />
          <circle className="p-foam" cx={x + f * 38} cy={-25} r={7.4} />
          <circle className="p-foam-hi" cx={x + f * 38} cy={-25} r={3.1} />
        </g>
      )}
      <path className="p-pad" d={back} strokeLinejoin="round" strokeWidth={2.4} />
      <path className="p-pad" d={seat} strokeLinejoin="round" strokeWidth={2.4} />
      <path className="p-trim" d={backTop + backBot + seatTop + seatBot} strokeWidth={1.1} fill="none" />
    </g>
  );
}

export function benchBounds(spec: Extract<PropSpec, { kind: "bench" }>): Bounds {
  if (spec.look === "end") return { minX: spec.x - 27, maxX: spec.x + 27, minY: 0, maxY: 46 };
  if (spec.look === "top") {
    const y = spec.y ?? 0;
    return { minX: spec.x - 76, maxX: spec.x + 46, minY: y - 19, maxY: y + 19 };
  }
  const g = benchGeometry(spec);
  const xs = [spec.x - g.f * 61, spec.x + g.f * 49, g.backEnd[0], g.hinge[0] + g.seatDir[0] * g.seatLen];
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: 0,
    maxY: Math.max(52, g.backEnd[1] + 4),
  };
}

export const TOWER = { bar: 226, dip: 132, barReach: 26, dipReach: 42, pushX: 66 };

function TowerFront({ spec }: { spec: Extract<PropSpec, { kind: "tower" }> }) {
  const x = spec.x;
  const bar = spec.bar ?? TOWER.bar;
  const dip = spec.dip ?? TOWER.dip;
  const w = 40;
  return (
    <g className="prop prop-tower">
      {[-1, 1].map((s) => (
        <g key={s}>
          <rect className="p-cap" x={x + s * w - 11} y={-3} width={22} height={4} rx={1.5} />
          <rect className="p-frame" x={x + s * w - 10} y={-6} width={20} height={6} rx={2} />
          <rect className="p-frame" x={x + s * w - 3.2} y={-(bar + 7)} width={6.4} height={bar + 1} />
          <path
            className="p-frame-line"
            d={`M${S([x + s * w, 28])}Q${S([x + s * (w - 14), 14])} ${S([x + s * (w - 14), 6])}`}
            strokeWidth={4}
            fill="none"
          />
          <rect className="p-trimfill" x={x + s * (w - 6) - 7} y={-(dip + 9)} width={14} height={6.5} rx={2} />
          <path className="p-frame-line" d={`M${S([x + s * (w - 10), dip - 5])}L${S([x + s * (w - 10), dip + 16])}`} strokeWidth={4} strokeLinecap="round" />
          <path className="p-frame-hi" d={`M${S([x + s * w, bar])}L${S([x + s * (w + 12), bar + 7])}`} strokeWidth={3.6} strokeLinecap="round" />
        </g>
      ))}
      <path className="p-frame-line" d={`M${S([x - w, 30])}L${S([x + w, 30])}`} strokeWidth={4} />
    </g>
  );
}

function TowerFrontBar({ spec }: { spec: Extract<PropSpec, { kind: "tower" }> }) {
  const bar = spec.bar ?? TOWER.bar;
  return (
    <g className="prop prop-tower-bar">
      <path className="p-bar-line" d={`M${S([spec.x - 41, bar])}L${S([spec.x + 41, bar])}`} strokeWidth={4.2} strokeLinecap="round" />
    </g>
  );
}

export function Tower({ spec }: { spec: Extract<PropSpec, { kind: "tower" }> }) {
  if (spec.look === "front") return <TowerFront spec={spec} />;
  const x = spec.x;
  const d = spec.dir ?? 1;
  const bar = spec.bar ?? TOWER.bar;
  const dip = spec.dip ?? TOWER.dip;
  const base = poly([
    [x - d * 22, 0],
    [x + d * 84, 0],
    [x + d * 84, 6],
    [x - d * 22, 6],
  ]);
  const upright = poly([
    [x - 3.2, 6],
    [x + 3.2, 6],
    [x + 3.2, bar + 7],
    [x - 3.2, bar + 7],
  ]);
  const brace = `M${S([x, 66])}Q${S([x + d * 30, 30])} ${S([x + d * 54, 6])}`;
  const bracket = `M${S([x, bar + 4])}L${S([x + d * TOWER.barReach, bar + 4])}`;
  const gusset = `M${S([x, bar - 12])}L${S([x + d * 12, bar + 3])}`;
  const arm = `M${S([x, dip])}L${S([x + d * TOWER.dipReach, dip])}`;
  const handle = `M${S([x + d * TOWER.dipReach, dip - 6])}L${S([x + d * TOWER.dipReach, dip + 17])}`;
  const pad = poly([
    [x + d * 3, dip + 2.4],
    [x + d * 30, dip + 2.4],
    [x + d * 30, dip + 8.4],
    [x + d * 3, dip + 8.4],
  ]);
  const px = x + d * TOWER.pushX;
  const pushHandle = `M${S([px - 5, 6])}L${S([px - 5, 13])}L${S([px + 5, 13])}L${S([px + 5, 6])}`;
  const angled = `M${S([x + d * TOWER.barReach, bar])}L${S([x + d * (TOWER.barReach + 10), bar + 8])}`;
  return (
    <g className="prop prop-tower">
      <path className="p-frame" d={base} />
      <rect className="p-cap" x={Math.min(x - d * 24, x - d * 14)} y={-2} width={10} height={4} rx={1.5} />
      <rect className="p-cap" x={Math.min(x + d * 80, x + d * 90)} y={-2} width={10} height={4} rx={1.5} />
      <path className="p-frame-line" d={brace} strokeWidth={4.6} fill="none" strokeLinecap="round" />
      <path className="p-frame" d={upright} />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} className="p-frame-dot" cx={x} cy={-(bar - 78 + i * 9)} r={0.9} />
      ))}
      <path className="p-frame-line" d={bracket + gusset} strokeWidth={4.6} strokeLinecap="round" />
      <path className="p-frame-hi" d={angled} strokeWidth={3.4} strokeLinecap="round" />
      <path className="p-frame-line" d={arm} strokeWidth={4.6} strokeLinecap="round" />
      <path className="p-frame-line" d={handle} strokeWidth={4.2} strokeLinecap="round" />
      <path className="p-trimfill" d={pad} strokeLinejoin="round" strokeWidth={2} />
      <path className="p-frame-line" d={pushHandle} strokeWidth={3.4} fill="none" strokeLinejoin="round" />
    </g>
  );
}

/** The pull-up bar is drawn over the hands so the grip reads clearly. */
export function TowerBar({ spec }: { spec: Extract<PropSpec, { kind: "tower" }> }) {
  if (spec.look === "front") return <TowerFrontBar spec={spec} />;
  const d = spec.dir ?? 1;
  const bar = spec.bar ?? TOWER.bar;
  const cx = spec.x + d * TOWER.barReach;
  return (
    <g className="prop prop-tower-bar">
      <circle className="p-bar" cx={cx} cy={-bar} r={3.9} />
      <circle className="p-bar-hi" cx={cx} cy={-bar} r={1.5} />
    </g>
  );
}

export function towerBounds(spec: Extract<PropSpec, { kind: "tower" }>): Bounds {
  const d = spec.dir ?? 1;
  const bar = spec.bar ?? TOWER.bar;
  if (spec.look === "front") return { minX: spec.x - 54, maxX: spec.x + 54, minY: 0, maxY: bar + 10 };
  return {
    minX: Math.min(spec.x - d * 24, spec.x + d * 90),
    maxX: Math.max(spec.x - d * 24, spec.x + d * 90),
    minY: 0,
    maxY: bar + 8,
  };
}

/** Square-plate dumbbell, drawn around the origin in SVG space. */
export function DumbbellShape({ look }: { look: "face" | "side" }): ReactNode {
  if (look === "face") {
    return (
      <g>
        <rect className="db-body" x={-9.2} y={-9.2} width={18.4} height={18.4} rx={2.8} />
        <rect className="db-edge" x={-7.7} y={-7.7} width={15.4} height={15.4} rx={2} fill="none" strokeWidth={0.7} />
        <rect className="db-slot" x={-4.2} y={-7.6} width={8.4} height={2.5} rx={1.2} />
        <circle className="db-face" cx={0} cy={1.2} r={5.1} />
        <circle className="db-ring" cx={0} cy={1.2} r={5.1} fill="none" strokeWidth={0.9} />
      </g>
    );
  }
  const plates = (x0: number) =>
    Array.from({ length: 6 }, (_, i) => <line key={i} className="db-edge" x1={x0 + i * 1.3} y1={-9} x2={x0 + i * 1.3} y2={9} strokeWidth={0.45} />);
  return (
    <g>
      <rect className="db-handle" x={-8} y={-1.9} width={16} height={3.8} rx={1.2} />
      <rect className="db-body" x={-16.4} y={-9.2} width={8.4} height={18.4} rx={1.6} />
      <rect className="db-body" x={8} y={-9.2} width={8.4} height={18.4} rx={1.6} />
      {plates(-15.2)}
      {plates(9.1)}
      <rect className="db-face" x={-18.4} y={-4.6} width={2.1} height={9.2} rx={0.8} />
      <rect className="db-face" x={16.3} y={-4.6} width={2.1} height={9.2} rx={0.8} />
    </g>
  );
}

export { dir };
