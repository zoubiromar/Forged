import { useId } from "react";
import { Icon } from "./Icon";

const HEX = "M32 3.5l24.7 14.25v28.5L32 60.5 7.3 46.25v-28.5z";
const INNER = "M32 10.5l18.6 10.75v21.5L32 53.5 13.4 42.75v-21.5z";

export function Medal({ icon, earned, size = 60 }: { icon: string; earned: boolean; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <span className={`medal ${earned ? "is-earned" : ""}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" aria-hidden>
        <defs>
          <linearGradient id={`mg${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="medal-stop-a" />
            <stop offset="1" className="medal-stop-b" />
          </linearGradient>
        </defs>
        <path d={HEX} className="medal-face" style={earned ? { fill: `url(#mg${id})` } : undefined} />
        <path d={INNER} className="medal-ring" />
        {earned && <path d="M32 3.5l24.7 14.25L32 32 7.3 17.75z" className="medal-shine" />}
      </svg>
      <Icon name={earned ? icon : "lock"} size={Math.round(size * 0.38)} stroke={2.1} className="medal-icon" />
    </span>
  );
}
