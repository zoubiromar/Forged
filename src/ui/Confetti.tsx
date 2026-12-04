import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../anim/clock";

/** One-shot burst of theme-coloured shards (square plates + stripes). */
export function Confetti({ count = 140 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = (canvas.width = canvas.clientWidth * dpr);
    const h = (canvas.height = canvas.clientHeight * dpr);
    const css = getComputedStyle(document.documentElement);
    const colors = ["--accent", "--accent-hi", "--accent-lo", "--text"].map((v) => css.getPropertyValue(v).trim() || "#e8132e");
    const parts = Array.from({ length: count }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const speed = (6 + Math.random() * 11) * dpr;
      return {
        x: w / 2 + (Math.random() - 0.5) * w * 0.2,
        y: h * 0.55,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: (4 + Math.random() * 7) * dpr,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() < 0.6 ? "plate" : "stripe",
        life: 1,
      };
    });
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of parts) {
        p.vy += 0.32 * dpr;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life = Math.max(0, 1 - (now - start) / 3200);
        if (p.y < h + 40 && p.life > 0) alive++;
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "plate") {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else {
          ctx.fillRect(-p.size / 5, -p.size, p.size / 2.5, p.size * 2);
        }
        ctx.restore();
      }
      if (alive > 0) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [count]);
  return <canvas ref={ref} className="confetti" aria-hidden />;
}
