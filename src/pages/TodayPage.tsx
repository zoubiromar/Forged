import { motion } from "motion/react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { createSession, useTodayPlan } from "../app/coach";
import { useOpenSession } from "../app/useOpenSession";
import { EXERCISE_MAP } from "../data/exercises";
import { GROUPS, MUSCLE_IDS, type GroupId, type MuscleId } from "../data/muscles";
import type { SessionLength } from "../data/types";
import { estimateSeconds, totalSets } from "../engine/generate";
import { groupStates } from "../engine/recovery";
import { addDays, dayKey, MONTHS, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "../lib/dates";
import { actions, useStore } from "../store/store";
import { Icon } from "../ui/Icon";
import { ExerciseThumb, Segmented, Stripes, TopBar } from "../ui/kit";
import { MuscleMap } from "../ui/MuscleMap";
import { formatRx } from "../ui/format";
import "./today.css";

const LENGTHS: { value: SessionLength; label: string }[] = [
  { value: "quick", label: "Quick" },
  { value: "standard", label: "Standard" },
  { value: "long", label: "Long" },
];

export function TodayPage() {
  const settings = useStore((s) => s.settings);
  const logs = useStore((s) => s.logs);
  const [length, setLength] = useState<SessionLength>(settings.length);
  const plan = useTodayPlan(length);
  const { open, dialog } = useOpenSession();
  const { now, states, recs, top, session } = plan;
  const minutes = Math.round(estimateSeconds(session.items) / 60);
  const groups = groupStates(states);
  const heat = Object.fromEntries(MUSCLE_IDS.map((m) => [m, states[m].fatigue])) as Record<MuscleId, number>;
  const sortedGroups = (Object.keys(GROUPS) as GroupId[]).map((g) => groups[g]).sort((a, b) => b.readiness - a.readiness);
  const doneToday = plan.trainedToday;
  const trainedDays = new Set(logs.map((l) => l.date));

  const start = () => open(session);
  const startAlt = (id: string, reasons: string[]) => open(createSession(id, "coach", { length, reasons, now }));

  return (
    <div className="page today">
      <TopBar title="Today" sub={`${WEEKDAYS_LONG[now.getDay()]} · ${MONTHS[now.getMonth()]} ${now.getDate()}`} back="/" />

      {doneToday.length > 0 && (
        <Link to={`/summary/${doneToday[doneToday.length - 1].id}`} className="done-banner">
          <span className="done-check">
            <Icon name="check" stroke={3} />
          </span>
          <span>
            <strong>{doneToday[doneToday.length - 1].title}</strong> logged today. Anything more is a bonus — keep it light.
          </span>
          <Icon name="chevron" />
        </Link>
      )}

      <div className="today-layout">
        <motion.section className="pick" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="pick-bg" />
          <div className="pick-badge">
            <Stripes /> Coach's pick
          </div>
          <h1 className="display pick-title">{top.template.name}</h1>
          <p className="pick-tag">{top.template.tagline}</p>
          <ul className="reasons">
            {top.reasons.map((r, i) => (
              <motion.li key={r} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.08 }}>
                <Icon name={i === top.reasons.length - 1 && /recover|rest/i.test(r) ? "heart" : "target"} size={18} />
                <span>{r}</span>
              </motion.li>
            ))}
          </ul>
          <div className="pick-stats">
            <div>
              <span className="display">{session.items.length}</span>
              <small>exercises</small>
            </div>
            <div>
              <span className="display">{totalSets(session.items)}</span>
              <small>sets</small>
            </div>
            <div>
              <span className="display">~{minutes}</span>
              <small>minutes</small>
            </div>
            <div>
              <span className="display">{Math.round(top.readiness * 100)}%</span>
              <small>ready</small>
            </div>
          </div>
          <div className="pick-actions">
            <Segmented
              className="len"
              value={length}
              options={LENGTHS}
              onChange={(v) => {
                setLength(v);
                actions.updateSettings({ length: v });
              }}
            />
            <button className="btn btn--primary pick-go" onClick={start}>
              <Icon name="play" size={18} /> Start workout
            </button>
          </div>
        </motion.section>

        <section className="card plan">
          <div className="section-title" style={{ marginTop: 4 }}>
            <h2>The plan</h2>
            <span className="faint">tap start to swap exercises</span>
          </div>
          <ol className="plan-list">
            {session.items.map((it, i) => {
              const ex = EXERCISE_MAP[it.exerciseId];
              return (
                <motion.li key={it.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
                  <span className="plan-idx">{String(i + 1).padStart(2, "0")}</span>
                  <ExerciseThumb id={ex.id} size={48} offset={i * 0.37} />
                  <div className="plan-text">
                    <div className="plan-role">{it.slot.label}</div>
                    <div className="plan-name">{ex.name}</div>
                  </div>
                  <div className="plan-rx display">{formatRx(it.rx)}</div>
                </motion.li>
              );
            })}
          </ol>
        </section>

        <section className="card readiness">
          <div className="section-title" style={{ marginTop: 4 }}>
            <h2>Recovery map</h2>
            <span className="legend">
              <i className="lg-fresh" /> fresh <i className="lg-hot" /> recovering
            </span>
          </div>
          <MuscleMap heat={heat} interactive />
          <div className="groups">
            {sortedGroups.map((g) => (
              <div key={g.id} className={`grp ${top.template.focus.includes(g.id) ? "is-focus" : ""}`}>
                <span className="grp-name">{GROUPS[g.id].name}</span>
                <span className="grp-bar">
                  <motion.i
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.round(g.readiness * 100)}%` }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  />
                </span>
                <span className="grp-val">{Math.round(g.readiness * 100)}%</span>
              </div>
            ))}
          </div>
        </section>

        <section className="alts">
          <div className="section-title">
            <h2>Also good today</h2>
          </div>
          <div className="alt-list">
            {recs
              .filter((r) => r.template.id !== top.template.id)
              .slice(0, 3)
              .map((r) => (
                <button key={r.template.id} className="alt" onClick={() => startAlt(r.template.id, r.reasons)}>
                  <ExerciseThumb id={r.template.cover} size={58} />
                  <span className="alt-text">
                    <strong>{r.template.name}</strong>
                    <small>{r.reasons[0] ?? r.template.tagline}</small>
                  </span>
                  <span className="alt-score display">{r.template.id === "recovery" ? "♥" : `${Math.round(r.readiness * 100)}%`}</span>
                </button>
              ))}
          </div>
          <Link to="/workouts" className="btn btn--ghost btn--block" style={{ marginTop: 12 }}>
            <Icon name="list" size={18} /> Browse all workouts
          </Link>
        </section>

        <section className="card week">
          <div className="section-title" style={{ marginTop: 4 }}>
            <h2>Last 7 days</h2>
          </div>
          <div className="week-strip">
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(now, i - 6);
              const k = dayKey(d);
              const dayLogs = logs.filter((l) => l.date === k);
              return (
                <div key={k} className={`ws ${dayLogs.length ? "is-on" : ""} ${i === 6 ? "is-today" : ""}`}>
                  <span className="ws-day">{WEEKDAYS_SHORT[d.getDay()]}</span>
                  <span className="ws-dot">{trainedDays.has(k) && <Icon name="check" size={14} stroke={3} />}</span>
                  <span className="ws-name">{dayLogs[0]?.title.replace(/ Day| Supersets/, "") ?? "Rest"}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      {dialog}
    </div>
  );
}
