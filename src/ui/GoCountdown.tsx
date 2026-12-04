import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic, sound } from "../lib/feedback";

const STEP_MS = 750;

/** Full-screen 3-2-1-GO before the workout clock starts. Tap anywhere to skip. */
export function GoCountdown({ title, onDone }: { title: string; onDone: () => void }) {
  const [n, setN] = useState(3);
  const finished = useRef(false);
  const done = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };
  useEffect(() => {
    const t = setInterval(() => setN((v) => v - 1), STEP_MS);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (n > 0) {
      sound.tick();
      haptic(12);
    } else if (n === 0) {
      sound.go();
      haptic([20, 40, 70]);
    } else {
      done();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return createPortal(
    <motion.div
      className="go"
      role="dialog"
      aria-label="Get ready"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      onClick={done}
    >
      <div className="go-glow" />
      <div className="go-title eyebrow">{title}</div>
      <div className="go-stage">
        <svg className="go-ring" viewBox="0 0 200 200" aria-hidden>
          <circle cx="100" cy="100" r="88" className="go-track" />
          <motion.circle
            key={n}
            cx="100"
            cy="100"
            r="88"
            className="go-sweep"
            initial={{ pathLength: 1 }}
            animate={{ pathLength: 0 }}
            transition={{ duration: STEP_MS / 1000, ease: "linear" }}
          />
        </svg>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={n}
            className={`go-num display ${n <= 0 ? "is-go" : ""}`}
            initial={{ scale: 2.2, opacity: 0, filter: "blur(8px)" }}
            animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
          >
            {n > 0 ? n : "GO"}
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="go-hint">Tap to skip</div>
    </motion.div>,
    document.body,
  );
}
