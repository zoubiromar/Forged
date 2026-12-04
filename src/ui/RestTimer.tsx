import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { restTimer, useRest } from "../app/rest";
import { clock } from "../lib/dates";
import { haptic, sound } from "../lib/feedback";
import { Link, useLocation } from "react-router-dom";
import { EXERCISE_MAP } from "../data/exercises";
import { Icon } from "./Icon";
import "./rest-timer.css";
import { ExerciseThumb, ProgressRing } from "./kit";

export function useCountdown(end: number, onDone: () => void) {
  const [left, setLeft] = useState(Math.max(0, (end - Date.now()) / 1000));
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const beeped = useRef<Set<number>>(new Set());
  useEffect(() => {
    beeped.current = new Set();
    const t = setInterval(() => {
      const l = Math.max(0, (end - Date.now()) / 1000);
      setLeft(l);
      const whole = Math.ceil(l);
      if (whole <= 3 && whole > 0 && !beeped.current.has(whole)) {
        beeped.current.add(whole);
        sound.tick();
        haptic(10);
      }
      if (l <= 0) {
        clearInterval(t);
        haptic([30, 30, 60]);
        doneRef.current();
      }
    }, 100);
    return () => clearInterval(t);
  }, [end]);
  return left;
}

function RestTimer({
  end,
  total,
  onDone,
  onAdd,
  nextThumb,
  to,
  raised,
  label,
}: {
  end: number;
  total: number;
  onDone: () => void;
  onAdd: (s: number) => void;
  nextThumb: string;
  to?: string;
  raised: boolean;
  label?: string;
}) {
  const left = useCountdown(end, () => {
    sound.go();
    onDone();
  });
  return (
    <motion.div
      className={`timer-sheet ${raised ? "timer-sheet--raised" : ""}`}
      role="timer"
      aria-label="Rest timer"
      initial={{ y: 120, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 120, opacity: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <ProgressRing value={left / total} size={76} stroke={6}>
        <span className="display timer-num">{clock(left)}</span>
      </ProgressRing>
      <div className="timer-text">
        {to ? (
          <Link to={to} className="timer-link">
            <div className="eyebrow">{label ?? "Rest"}</div>
            <strong>{label === "Superset" ? "Go straight to your partner move." : "Next set when the ring empties."}</strong>
            <span className="timer-sub">{EXERCISE_MAP[nextThumb]?.name}</span>
          </Link>
        ) : (
          <>
            <div className="eyebrow">Rest</div>
            <strong>Breathe. Next set when the ring empties.</strong>
          </>
        )}
      </div>
      <ExerciseThumb id={nextThumb} size={0} className="timer-thumb" />
      <div className="timer-actions">
        <button className="chip" onClick={() => onAdd(15)}>
          +15s
        </button>
        <button className="chip chip--accent" onClick={onDone}>
          <Icon name="skip" size={14} /> Skip
        </button>
      </div>
    </motion.div>
  );
}

/** App-level rest overlay so the countdown keeps running on any page. */
export function GlobalRestTimer() {
  const rest = useRest();
  const { pathname } = useLocation();
  const here = rest?.to === pathname;
  return (
    <AnimatePresence>
      {rest && (
        <RestTimer
          key={rest.end - rest.total * 1000}
          end={rest.end}
          total={rest.total}
          nextThumb={rest.exerciseId}
          to={here ? undefined : rest.to}
          label={rest.label}
          raised={pathname === "/session"}
          onDone={() => restTimer.stop()}
          onAdd={(s) => restTimer.add(s)}
        />
      )}
    </AnimatePresence>
  );
}
