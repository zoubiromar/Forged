import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Figure, type FigureVariant } from "../anim/Figure";
import { EXERCISE_MAP } from "../data/exercises";
import { Icon, type IconName } from "./Icon";
import { prefersReducedMotion } from "../anim/clock";
import { haptic } from "../lib/feedback";
import "./kit.css";

export function TopBar({
  title,
  back = true,
  right,
  onBack,
  sub,
}: {
  title?: ReactNode;
  back?: boolean | string;
  right?: ReactNode;
  onBack?: () => void;
  sub?: ReactNode;
}) {
  const nav = useNavigate();
  const goBack = () => {
    if (onBack) return onBack();
    if (typeof back === "string") nav(back);
    else if (window.history.length > 1) nav(-1);
    else nav("/");
  };
  return (
    <header className="topbar">
      <div className="topbar-side">
        {back && (
          <button className="icon-btn" onClick={goBack} aria-label="Back">
            <Icon name="back" />
          </button>
        )}
      </div>
      <div className="topbar-title">
        {title && <div className="topbar-name">{title}</div>}
        {sub && <div className="topbar-sub">{sub}</div>}
      </div>
      <div className="topbar-side topbar-right">{right}</div>
    </header>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  active,
  className,
}: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}) {
  return (
    <button className={`icon-btn ${active ? "is-active" : ""} ${className ?? ""}`} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} />
    </button>
  );
}

/** Animated exercise tile used on the left of every list row. */
/** True once the element has come within `margin` of the viewport (stays true). */
function useNearViewport(enabled: boolean, margin = "300px") {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(!enabled);
  useEffect(() => {
    if (near || !ref.current || typeof IntersectionObserver === "undefined") {
      if (!near) setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near, margin]);
  return { ref, near };
}

export function ExerciseThumb({
  id,
  size = 64,
  variant = "thumb",
  playing = true,
  offset = 0,
  className,
  lazy = false,
}: {
  id: string;
  size?: number;
  variant?: FigureVariant;
  playing?: boolean;
  offset?: number;
  className?: string;
  /** Defer drawing the figure until the thumb scrolls near the viewport (long grids). */
  lazy?: boolean;
}) {
  const ex = EXERCISE_MAP[id];
  const { ref, near } = useNearViewport(lazy);
  if (!ex) return null;
  return (
    <div ref={ref} className={`thumb ${className ?? ""}`} style={{ width: size, height: size }}>
      <div className="thumb-stripes" />
      {near && <Figure anim={ex.anim} primary={ex.primary} secondary={ex.secondary} variant={variant} playing={playing} offset={offset} label={ex.name} />}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, size = 40 }: { checked: boolean; onChange: (v: boolean) => void; label: string; size?: number }) {
  const [burst, setBurst] = useState(0);
  return (
    <button
      className={`check ${checked ? "is-on" : ""}`}
      style={{ width: size, height: size }}
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        if (!checked) setBurst((b) => b + 1);
        haptic(checked ? 8 : [12, 30, 18]);
        onChange(!checked);
      }}
    >
      <svg viewBox="0 0 40 40" className="check-svg">
        <rect className="check-box" x="3" y="3" width="34" height="34" rx="11" />
        <path className="check-mark" d="M12 20.5l5.5 5.5L28.5 14" />
      </svg>
      <AnimatePresence>
        {burst > 0 && checked && (
          <motion.span
            key={burst}
            className="check-burst"
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 2.1, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </button>
  );
}

export function RerollButton({ onClick, disabled, spinKey }: { onClick: () => void; disabled?: boolean; spinKey: number }) {
  return (
    <button
      className="reroll"
      onClick={(e) => {
        e.stopPropagation();
        haptic(10);
        onClick();
      }}
      disabled={disabled}
      aria-label="Swap for a similar exercise"
      title="Swap for a similar exercise"
    >
      <motion.span
        key={spinKey}
        initial={{ rotate: -200, scale: 0.7 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        style={{ display: "grid" }}
      >
        <Icon name="reroll" size={20} />
      </motion.span>
    </button>
  );
}

export function ProgressRing({
  value,
  size = 64,
  stroke = 6,
  children,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={`ring ${className ?? ""}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <motion.circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-inner">{children}</div>
    </div>
  );
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="sheet"
            role="dialog"
            aria-modal
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grip" />
            {title && <h3 className="sheet-title">{title}</h3>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

let toastPush: ((t: string) => void) | null = null;
export const toast = (t: string) => toastPush?.(t);

export function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([]);
  const n = useRef(0);
  useEffect(() => {
    toastPush = (text) => {
      const id = ++n.current;
      setItems((list) => [...list.slice(-2), { id, text }]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== id)), 2600);
    };
    return () => {
      toastPush = null;
    };
  }, []);
  return (
    <div className="toaster" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            className="toast"
            initial={{ y: 20, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -10, opacity: 0 }}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Slow rising embers drawn on a canvas, coloured by the active theme. */
export function Embers({ density = 36, className }: { density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const parts = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.8,
      v: 0.00012 + Math.random() * 0.00032,
      drift: (Math.random() - 0.5) * 0.00008,
      phase: Math.random() * Math.PI * 2,
    }));
    let color = getComputedStyle(document.documentElement).getPropertyValue("--accent-hi").trim() || "#ff4a5e";
    let tick = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      if (++tick % 90 === 0) color = getComputedStyle(document.documentElement).getPropertyValue("--accent-hi").trim() || color;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y -= p.v * dt;
        p.x += p.drift * dt + Math.sin(now / 1400 + p.phase) * 0.00004 * dt;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        const alpha = Math.max(0, Math.min(1, (1 - p.y) * 1.4)) * (0.35 + 0.35 * Math.sin(now / 600 + p.phase));
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [density]);
  return <canvas ref={ref} className={`embers ${className ?? ""}`} aria-hidden />;
}

export function Stat({ value, label, accent }: { value: ReactNode; label: ReactNode; accent?: boolean }) {
  return (
    <div className={`stat ${accent ? "stat--accent" : ""}`}>
      <div className="stat-value display">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={`seg ${className ?? ""}`} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          className={`seg-btn ${o.value === value ? "is-on" : ""}`}
          onClick={() => onChange(o.value)}
        >
          {o.value === value && (
            <motion.span layoutId={`seg-${className ?? "x"}`} className="seg-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
          )}
          <span className="seg-label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Stripes({ className }: { className?: string }) {
  return (
    <span className={`stripes ${className ?? ""}`} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}
