import { memo, useId, useState } from "react";
import { MUSCLES, type MuscleId } from "../data/muscles";
import "./muscle-map.css";

type Pt = [number, number];
type Region = { m: MuscleId | null; pts: Pt[] };

const FRONT_LEFT: Region[] = [
  {
    m: "traps",
    pts: [
      [44, 27],
      [44.6, 32.4],
      [36.4, 35],
      [40.4, 30.8],
    ],
  },
  {
    m: "frontDelts",
    pts: [
      [36.6, 35.4],
      [44.2, 33.8],
      [40.2, 40.2],
      [34.2, 47],
      [31.6, 43.8],
    ],
  },
  {
    m: "sideDelts",
    pts: [
      [35.6, 35.2],
      [31.2, 43.6],
      [28.6, 50.2],
      [26.8, 44.2],
      [29.8, 37.8],
    ],
  },
  {
    m: "chest",
    pts: [
      [49.4, 36.2],
      [44.8, 34.6],
      [41, 40.4],
      [35, 47.2],
      [35.8, 53.4],
      [41.6, 57.2],
      [49.4, 56.4],
    ],
  },
  {
    m: "biceps",
    pts: [
      [28.8, 51],
      [34, 48.6],
      [35.2, 55.4],
      [33.6, 65],
      [29.4, 69.8],
      [26.2, 66],
      [25.8, 57.4],
    ],
  },
  {
    m: "forearms",
    pts: [
      [26.2, 71.2],
      [32.6, 69],
      [31.6, 79.6],
      [28.6, 90],
      [24.6, 95.6],
      [21.6, 93.8],
      [21.8, 82.2],
    ],
  },
  {
    m: null,
    pts: [
      [21.6, 95.2],
      [24.6, 96.8],
      [25.2, 104.2],
      [21.4, 106.4],
      [18.4, 101.4],
    ],
  },
  {
    m: "abs",
    pts: [
      [49.4, 58.2],
      [42.6, 58.8],
      [42.2, 66.2],
      [49.4, 66.2],
    ],
  },
  {
    m: "abs",
    pts: [
      [49.4, 67.6],
      [42.2, 67.6],
      [42.2, 76.2],
      [49.4, 76.2],
    ],
  },
  {
    m: "abs",
    pts: [
      [49.4, 77.6],
      [42.2, 77.6],
      [42.6, 87.2],
      [49.4, 88],
    ],
  },
  {
    m: "abs",
    pts: [
      [49.4, 89.4],
      [42.8, 88.6],
      [45.2, 97.8],
      [49.4, 100.6],
    ],
  },
  {
    m: "obliques",
    pts: [
      [41, 58.4],
      [35.4, 54.6],
      [34.2, 64],
      [35.2, 76],
      [37.6, 86],
      [41.6, 92.2],
      [40.8, 77],
      [40.8, 66],
    ],
  },
  {
    m: "abductors",
    pts: [
      [36.6, 88.4],
      [41.6, 95.2],
      [38.2, 104],
      [34.2, 103.2],
      [34.6, 94],
    ],
  },
  {
    m: "quads",
    pts: [
      [43.6, 99.6],
      [38.8, 105.4],
      [34.2, 104.6],
      [32.6, 116],
      [33.2, 130],
      [35.6, 142],
      [40, 146.6],
      [44, 144],
      [45.6, 130],
      [46.2, 114],
    ],
  },
  {
    m: "adductors",
    pts: [
      [49.2, 103.4],
      [46.6, 102.4],
      [47.2, 116],
      [45.8, 131.6],
      [47, 136],
      [49.2, 118],
    ],
  },
  {
    m: null,
    pts: [
      [36.2, 147.6],
      [43.8, 147.6],
      [43.4, 153.2],
      [37, 153.2],
    ],
  },
  {
    m: "calves",
    pts: [
      [36, 155],
      [43.6, 155],
      [43.2, 168],
      [41.6, 182],
      [40.2, 191.6],
      [37.2, 191.6],
      [35.6, 180],
      [35, 166],
    ],
  },
  {
    m: null,
    pts: [
      [37.2, 193],
      [40.6, 193],
      [42.2, 200.4],
      [35.4, 201],
    ],
  },
];

const BACK_LEFT: Region[] = [
  {
    m: "traps",
    pts: [
      [50, 26.4],
      [45.2, 28.2],
      [37.2, 34.6],
      [43.2, 37.2],
      [50, 50],
    ],
  },
  {
    m: "rearDelts",
    pts: [
      [37, 35.4],
      [43, 37.8],
      [38.6, 42.4],
      [33.2, 46.4],
      [31.4, 42.4],
    ],
  },
  {
    m: "sideDelts",
    pts: [
      [36.2, 35],
      [31.2, 42],
      [28.6, 50.2],
      [26.8, 44.2],
      [29.8, 37.8],
    ],
  },
  {
    m: "upperBack",
    pts: [
      [50, 51.4],
      [43.6, 38.6],
      [39.4, 43.2],
      [40.6, 52.4],
      [45.4, 58.2],
      [50, 60.4],
    ],
  },
  {
    m: "lats",
    pts: [
      [38.6, 43.6],
      [33.6, 47.2],
      [34.8, 56.6],
      [37.8, 68.4],
      [42.2, 78.2],
      [46.6, 82.2],
      [49.4, 80.4],
      [49.4, 61.8],
      [44.8, 59.2],
      [39.8, 53],
    ],
  },
  {
    m: "lowerBack",
    pts: [
      [49.4, 81.8],
      [46.8, 83.6],
      [44.4, 90.2],
      [44.8, 97.6],
      [49.4, 98.6],
    ],
  },
  {
    m: "triceps",
    pts: [
      [28.8, 51],
      [33.4, 47.6],
      [35.2, 54.6],
      [33.6, 64.4],
      [29.4, 69.8],
      [26.2, 66],
      [25.8, 57.4],
    ],
  },
  {
    m: "forearms",
    pts: [
      [26.2, 71.2],
      [32.6, 69],
      [31.6, 79.6],
      [28.6, 90],
      [24.6, 95.6],
      [21.6, 93.8],
      [21.8, 82.2],
    ],
  },
  {
    m: null,
    pts: [
      [21.6, 95.2],
      [24.6, 96.8],
      [25.2, 104.2],
      [21.4, 106.4],
      [18.4, 101.4],
    ],
  },
  {
    m: "abductors",
    pts: [
      [43.2, 90],
      [37.6, 92.6],
      [34.6, 100.4],
      [38.2, 99.4],
      [43.8, 97.2],
    ],
  },
  {
    m: "glutes",
    pts: [
      [49.4, 100],
      [44.6, 98.8],
      [38.4, 100.8],
      [34.8, 108.4],
      [36.2, 117],
      [42.2, 121],
      [49.4, 119.4],
    ],
  },
  {
    m: "hamstrings",
    pts: [
      [46.6, 122.4],
      [42.2, 122.4],
      [36.2, 118.4],
      [33.8, 128.4],
      [34.6, 140],
      [38.6, 146.6],
      [44, 145.8],
      [46.2, 136],
      [47, 128.4],
    ],
  },
  {
    m: "adductors",
    pts: [
      [49.2, 121],
      [48, 122.6],
      [47.6, 128.4],
      [46.8, 135.6],
      [49.2, 128],
    ],
  },
  {
    m: null,
    pts: [
      [36.2, 147.6],
      [43.8, 147.6],
      [43.4, 153.2],
      [37, 153.2],
    ],
  },
  {
    m: "calves",
    pts: [
      [35.8, 154.6],
      [43.6, 154.6],
      [44.6, 163.4],
      [43, 174.4],
      [40.6, 186.4],
      [37.6, 186.4],
      [35, 174.4],
      [34.6, 162.4],
    ],
  },
  {
    m: null,
    pts: [
      [37, 188.4],
      [41, 188.4],
      [41.6, 196.4],
      [36.6, 196.4],
    ],
  },
];

const mirror = (r: Region): Region => ({ m: r.m, pts: r.pts.map(([x, y]) => [100 - x, y] as Pt).reverse() });
const both = (left: Region[]) => [...left, ...left.map(mirror)];
const FRONT = both(FRONT_LEFT);
const BACK = both(BACK_LEFT);
const ptsStr = (pts: Pt[]) => pts.map((p) => p.join(",")).join(" ");

export interface MuscleMapProps {
  primary?: MuscleId[];
  secondary?: MuscleId[];
  /** Fatigue 0..1 per muscle — switches the map into heat mode. */
  heat?: Partial<Record<MuscleId, number>>;
  compact?: boolean;
  labels?: boolean;
  interactive?: boolean;
  className?: string;
}

function MuscleMapImpl({ primary = [], secondary = [], heat, compact, labels = true, interactive, className }: MuscleMapProps) {
  const id = useId().replace(/[:«»]/g, "");
  const [focus, setFocus] = useState<MuscleId | null>(null);
  const view = (regions: Region[], dx: number) =>
    regions.map((r, i) => {
      const m = r.m;
      let cls = "mm-r";
      let op: number | undefined;
      if (!m) cls += " mm-neutral";
      else if (heat) {
        op = Math.max(0, Math.min(1, heat[m] ?? 0));
        cls += " mm-heat";
      } else if (primary.includes(m)) cls += " mm-p";
      else if (secondary.includes(m)) cls += " mm-s";
      if (m && focus === m) cls += " mm-focus";
      return (
        <g key={`${dx}-${i}`} transform={`translate(${dx} 0)`}>
          <polygon className={cls} points={ptsStr(r.pts)} onClick={interactive && m ? () => setFocus(focus === m ? null : m) : undefined} />
          {heat && m && op !== undefined && op > 0.06 && (
            <polygon className="mm-heat-fill" points={ptsStr(r.pts)} style={{ opacity: Math.min(1, Math.pow(op, 0.85) * 1.05) }} />
          )}
        </g>
      );
    });
  const label = focus ? MUSCLES[focus].name : null;
  const heatPct = focus && heat ? Math.round((1 - (heat[focus] ?? 0)) * 100) : null;
  return (
    <div className={`mm ${compact ? "mm--compact" : ""} ${className ?? ""}`}>
      <svg viewBox="0 0 212 212" role="img" aria-label="Muscle map">
        <defs>
          <filter id={`mmglow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
        </defs>
        <g className="mm-body">
          <ellipse className="mm-head" cx={50} cy={15.5} rx={8.8} ry={10.6} />
          <polygon className="mm-neutral" points="45.4,24.6 54.6,24.6 55.6,30.4 44.4,30.4" />
          <ellipse className="mm-head" cx={162} cy={15.5} rx={8.8} ry={10.6} />
          <polygon className="mm-neutral" points="157.4,24.6 166.6,24.6 167.6,30.4 156.4,30.4" />
        </g>
        {!heat && (
          <g filter={`url(#mmglow-${id})`} className="mm-glow">
            {[...FRONT.map((r) => ({ r, dx: 0 })), ...BACK.map((r) => ({ r, dx: 112 }))]
              .filter(({ r }) => r.m && primary.includes(r.m))
              .map(({ r, dx }, i) => (
                <polygon key={i} transform={`translate(${dx} 0)`} points={ptsStr(r.pts)} />
              ))}
          </g>
        )}
        {view(FRONT, 0)}
        {view(BACK, 112)}
        {labels && !compact && (
          <g className="mm-labels">
            <text x={50} y={210} textAnchor="middle">
              FRONT
            </text>
            <text x={162} y={210} textAnchor="middle">
              BACK
            </text>
          </g>
        )}
      </svg>
      {interactive && (
        <div className={`mm-tip ${label ? "is-on" : ""}`}>
          {label ? (
            <>
              <strong>{label}</strong>
              {heatPct !== null && <span>{heatPct}% recovered</span>}
            </>
          ) : (
            <span>Tap a muscle</span>
          )}
        </div>
      )}
    </div>
  );
}

export const MuscleMap = memo(MuscleMapImpl);
