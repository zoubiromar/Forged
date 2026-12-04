import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { EXERCISE_MAP } from "../data/exercises";
import { MUSCLE_IDS, type MuscleId } from "../data/muscles";
import { toUnits } from "../engine/progression";
import { weekStreak } from "../engine/stats";
import { badgesUnlockedBy } from "../engine/badges";
import { Medal } from "../ui/Medal";
import { formatDuration, MONTHS, parseDay, WEEKDAYS_LONG } from "../lib/dates";
import { actions, useStore } from "../store/store";
import type { WorkoutLog } from "../store/types";
import { Confetti } from "../ui/Confetti";
import { Icon } from "../ui/Icon";
import { ExerciseThumb, TopBar } from "../ui/kit";
import { MuscleMap } from "../ui/MuscleMap";
import "./summary.css";

const FEELS: { v: NonNullable<WorkoutLog["feel"]>; label: string }[] = [
  { v: 1, label: "Easy" },
  { v: 2, label: "Good" },
  { v: 3, label: "Solid" },
  { v: 4, label: "Hard" },
  { v: 5, label: "Brutal" },
];

function CountUp({ to, decimals = 0 }: { to: number; decimals?: number }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => v.toLocaleString(undefined, { maximumFractionDigits: decimals, minimumFractionDigits: decimals }));
  useEffect(() => {
    const c = animate(mv, to, { duration: 1.4, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [mv, to]);
  return <motion.span>{text}</motion.span>;
}

export function musclesFromLoad(load: WorkoutLog["load"]): { primary: MuscleId[]; secondary: MuscleId[] } {
  const primary = MUSCLE_IDS.filter((m) => (load[m] ?? 0) >= 2.5);
  const secondary = MUSCLE_IDS.filter((m) => (load[m] ?? 0) >= 0.75 && !primary.includes(m));
  return { primary, secondary };
}

export function SummaryPage() {
  const { logId } = useParams();
  const log = useStore((s) => s.logs.find((l) => l.id === logId));
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  if (!log) {
    return (
      <div className="page">
        <TopBar title="Summary" back="/" />
        <p className="empty">That workout isn't in your log.</p>
      </div>
    );
  }
  const d = parseDay(log.date);
  const minutes = Math.max(1, Math.round((log.finishedAt - log.startedAt) / 60000));
  const { primary, secondary } = musclesFromLoad(log.load);
  const fresh = Date.now() - log.finishedAt < 60_000;
  const streak = weekStreak(logs, new Date(), settings.weekStart, settings.weeklyGoal);
  const unlocked = badgesUnlockedBy(log.id, logs, settings);
  return (
    <div className="page summary">
      {fresh && <Confetti />}
      <TopBar title="Summary" back="/" />
      <motion.section
        className="win"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 160, damping: 18 }}
      >
        <motion.div
          className="win-trophy"
          initial={{ rotate: -20, scale: 0.4 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 12, delay: 0.1 }}
        >
          <Icon name="trophy" size={40} />
        </motion.div>
        <div className="eyebrow">
          {WEEKDAYS_LONG[d.getDay()]} · {MONTHS[d.getMonth()]} {d.getDate()}
        </div>
        <h1 className="display win-title">Workout complete</h1>
        <p className="win-sub">{log.title} — logged to your calendar.</p>
        <div className="win-stats">
          <div>
            <span className="display">
              <CountUp to={minutes} />
            </span>
            <small>minutes</small>
          </div>
          <div>
            <span className="display">
              <CountUp to={log.totalSets} />
            </span>
            <small>sets</small>
          </div>
          <div>
            <span className="display">
              <CountUp to={log.totalReps} />
            </span>
            <small>reps</small>
          </div>
          {log.volume > 0 ? (
            <div>
              <span className="display">
                <CountUp to={toUnits(log.volume, settings.units)} />
              </span>
              <small>{settings.units} moved</small>
            </div>
          ) : (
            <div>
              <span className="display">
                <CountUp to={log.exercises.length} />
              </span>
              <small>exercises</small>
            </div>
          )}
        </div>
        {streak > 0 && (
          <div className="win-streak">
            <Icon name="flame" size={18} /> {streak}-week streak
          </div>
        )}
      </motion.section>

      {log.prs.length > 0 && (
        <section className="prs">
          {log.prs.map((id) => (
            <div key={id} className="pr">
              <Icon name="sparkle" size={18} />
              <span>
                New personal best on <strong>{EXERCISE_MAP[id]?.name}</strong>
              </span>
            </div>
          ))}
        </section>
      )}

      {unlocked.length > 0 && (
        <section className="unlocks">
          {unlocked.map((b, i) => (
            <motion.div
              key={b.id}
              className="unlock"
              initial={{ opacity: 0, y: 18, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.45 + i * 0.14, type: "spring", stiffness: 200, damping: 18 }}
            >
              <motion.span
                className="unlock-medal"
                initial={{ rotateY: 200, scale: 0.6 }}
                animate={{ rotateY: 0, scale: 1 }}
                transition={{ delay: 0.55 + i * 0.14, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              >
                <Medal icon={b.icon} earned size={58} />
              </motion.span>
              <div className="unlock-text">
                <div className="eyebrow">Trophy unlocked</div>
                <strong>{b.name}</strong>
                <small>{b.desc}</small>
              </div>
            </motion.div>
          ))}
        </section>
      )}

      <section className="card feel">
        <h2 className="display">How did it feel?</h2>
        <div className="feel-row">
          {FEELS.map((f) => (
            <button key={f.v} className={`feel-btn ${log.feel === f.v ? "is-on" : ""}`} onClick={() => actions.updateLog(log.id, { feel: f.v })}>
              <span className="feel-bars">
                {Array.from({ length: 5 }, (_, i) => (
                  <i key={i} className={i < f.v ? "on" : ""} />
                ))}
              </span>
              {f.label}
            </button>
          ))}
        </div>
      </section>

      <div className="sum-grid">
        <section className="card">
          <div className="section-title" style={{ marginTop: 4 }}>
            <h2>Muscles hit</h2>
          </div>
          <MuscleMap primary={primary} secondary={secondary} />
        </section>
        <section className="card">
          <div className="section-title" style={{ marginTop: 4 }}>
            <h2>What you did</h2>
            <span className="faint">{formatDuration(minutes * 60)}</span>
          </div>
          <ul className="did">
            {log.exercises.map((e, i) => (
              <li key={i}>
                <ExerciseThumb id={e.exerciseId} size={44} playing={false} />
                <div className="did-text">
                  <strong>{e.name}</strong>
                  <small>
                    {e.sets.length} × {e.sets.map((s) => `${s.reps}${e.rx.kind === "time" ? "s" : ""}`).join(" / ")}
                    {e.sets[0]?.weight ? ` @ ${toUnits(e.sets[0].weight, settings.units)} ${settings.units}` : ""}
                  </small>
                </div>
                {e.completed && <Icon name="check" size={18} stroke={2.6} className="did-check" />}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="sum-actions">
        <Link to={`/calendar?d=${log.date}`} className="btn btn--primary">
          <Icon name="calendar" size={18} /> View in calendar
        </Link>
        <Link to="/" className="btn btn--ghost">
          <Icon name="home" size={18} /> Home
        </Link>
      </div>
    </div>
  );
}
