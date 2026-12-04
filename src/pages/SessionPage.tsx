import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sessionContext } from "../app/coach";
import { restTimer } from "../app/rest";
import { EXERCISE_MAP } from "../data/exercises";
import { GROUPS } from "../data/muscles";
import type { Role } from "../data/types";
import { TEMPLATE_MAP } from "../data/workouts";
import { estimateSeconds, reroll, rerollOptions, totalSets } from "../engine/generate";
import { MAX_SESSION_MS } from "../engine/log";
import { toUnits } from "../engine/progression";
import { clock } from "../lib/dates";
import { haptic, sound } from "../lib/feedback";
import { useWakeLock } from "../lib/wakeLock";
import { actions, useStore } from "../store/store";
import type { ActiveSession, SessionItem } from "../store/types";
import { BandDots, bandName } from "../ui/equipment";
import { rangeText } from "../ui/format";
import { GoCountdown } from "../ui/GoCountdown";
import { Icon } from "../ui/Icon";
import { Checkbox, ExerciseThumb, ProgressRing, RerollButton, Sheet, TopBar, toast } from "../ui/kit";
import "./session.css";

const PHASES: { id: string; label: string; roles: Role[] }[] = [
  { id: "warm", label: "Warm-up", roles: ["warmup"] },
  { id: "main", label: "Main work", roles: ["main", "secondary"] },
  { id: "acc", label: "Accessories", roles: ["accessory", "isolation", "finisher", "conditioning"] },
  { id: "core", label: "Core", roles: ["core"] },
  { id: "cool", label: "Cool-down", roles: ["cooldown"] },
];

export function Elapsed({ since }: { since?: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [since]);
  if (!since) return <>0:00</>;
  const ms = Date.now() - since;
  return <>{ms > MAX_SESSION_MS ? "3h+" : clock(ms / 1000)}</>;
}

export function SessionPage() {
  const active = useStore((s) => s.active);
  const units = useStore((s) => s.settings.units);
  const nav = useNavigate();
  const [spin, setSpin] = useState<Record<string, number>>({});
  const [ending, setEnding] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [countdown, setCountdown] = useState(false);
  useWakeLock(!!active?.startedAt);

  if (!active) {
    return (
      <div className="page">
        <TopBar title="Workout" back="/" />
        <div className="empty-state card">
          <Icon name="bolt" size={34} />
          <h2 className="display">No workout open</h2>
          <p className="muted">Pick today's coach session or choose one from the list.</p>
          <div className="empty-actions">
            <Link to="/today" className="btn btn--primary">
              Today's workout
            </Link>
            <Link to="/workouts" className="btn btn--ghost">
              Select a workout
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const session = active;
  const template = TEMPLATE_MAP[session.templateId];
  const done = session.items.filter((i) => i.done).length;
  const total = session.items.length;
  const allDone = done === total && total > 0;
  const minutes = Math.round(estimateSeconds(session.items) / 60);

  const toggle = (index: number, value: boolean) => {
    if (value) sound.check();
    actions.updateActive((a) => ({
      ...a,
      startedAt: a.startedAt ?? Date.now(),
      items: a.items.map((it, i) => (i === index ? { ...it, done: value } : it)),
    }));
    if (value && done + 1 === total) {
      haptic([20, 40, 20, 40, 60]);
      toast("Every exercise checked — finish strong!");
    }
  };

  const swap = (index: number) => {
    const before = session.items[index].exerciseId;
    const next = reroll(session, index, sessionContext(session), template);
    const after = next.items[index].exerciseId;
    if (after === before) {
      toast("No other exercise fits this slot with your gear");
      return;
    }
    actions.setActive(next);
    setSpin((s) => ({ ...s, [session.items[index].key]: (s[session.items[index].key] ?? 0) + 1 }));
  };

  const finish = () => {
    const log = actions.finishActive();
    if (log) {
      restTimer.stop();
      sound.win();
      haptic([30, 50, 30, 50, 120]);
      nav(`/summary/${log.id}`, { replace: true });
    }
  };

  const discard = () => {
    restTimer.stop();
    actions.setActive(null);
    setEnding(false);
    nav("/");
  };

  const phases = PHASES.map((p) => ({
    ...p,
    items: session.items.map((it, index) => ({ it, index })).filter(({ it }) => p.roles.includes(it.slot.role)),
  })).filter((p) => p.items.length > 0);

  return (
    <div className="page session">
      <TopBar
        title={session.title}
        sub={session.source === "coach" ? "Coach's pick" : template?.tagline}
        back="/"
        right={
          <button className="icon-btn" aria-label="End workout" onClick={() => setEnding(true)}>
            <Icon name="close" />
          </button>
        }
      />

      <motion.section className="sess-head" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="sess-head-main">
          <div className="sess-chips">
            {session.focus.map((g) => (
              <span key={g} className="chip chip--soft">
                {GROUPS[g].name}
              </span>
            ))}
            {session.format === "superset" && <span className="chip">Supersets</span>}
            {session.format === "circuit" && <span className="chip">Circuit × {session.rounds}</span>}
          </div>
          <h1 className="display sess-title">{session.title}</h1>
          <div className="sess-stats">
            <span>
              <strong>{total}</strong> exercises
            </span>
            <span>
              <strong>{totalSets(session.items)}</strong> sets
            </span>
            <span>
              ~<strong>{minutes}</strong> min
            </span>
          </div>
          {session.reasons && session.reasons.length > 0 && (
            <button className="why" onClick={() => setShowWhy((v) => !v)}>
              <Icon name="info" size={16} /> Why this workout?
              <Icon name="chevronDown" size={16} style={{ transform: showWhy ? "rotate(180deg)" : undefined, transition: "transform .3s" }} />
            </button>
          )}
          <AnimatePresence>
            {showWhy && session.reasons && (
              <motion.ul className="why-list" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                {session.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        <div className="sess-progress">
          <ProgressRing value={total ? done / total : 0} size={104} stroke={8}>
            <div>
              <div className="display sess-pct">{done}</div>
              <div className="sess-of">of {total}</div>
            </div>
          </ProgressRing>
          {session.startedAt ? (
            <div className="timer-pill">
              <span className="rec-dot" />
              <Elapsed since={session.startedAt} />
            </div>
          ) : (
            <button className="btn btn--primary start-btn" onClick={() => setCountdown(true)}>
              <Icon name="play" size={16} /> Start
            </button>
          )}
        </div>
      </motion.section>

      {session.format === "circuit" && (
        <div className="circuit-note">
          <Icon name="repeat" size={18} />
          <span>
            Do each move back-to-back, rest 60–90 s, then repeat for <strong>{session.rounds} rounds</strong>. Check a move once all rounds are done.
          </span>
        </div>
      )}

      <div className="phases">
        {phases.map((p) => (
          <section key={p.id} className="phase">
            <div className="phase-head">
              <span className="phase-label">{p.label}</span>
              <span className="phase-count">
                {p.items.filter(({ it }) => it.done).length}/{p.items.length}
              </span>
            </div>
            <ol className="xlist">
              {p.items.map(({ it, index }) => (
                <ExerciseRow
                  key={it.key}
                  item={it}
                  index={index}
                  session={session}
                  units={units}
                  spinKey={spin[it.key] ?? 0}
                  onToggle={(v) => toggle(index, v)}
                  onSwap={() => swap(index)}
                />
              ))}
            </ol>
          </section>
        ))}
      </div>

      <div className="finish-bar">
        <div className="finish-inner">
          <div className="finish-progress">
            <motion.i animate={{ width: `${total ? (done / total) * 100 : 0}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
          </div>
          <div className="finish-row">
            <button className="finish-early" onClick={() => setEnding(true)}>
              {done > 0 && !allDone ? "End early" : "Options"}
            </button>
            <button className={`btn btn--primary finish-btn ${allDone ? "is-ready" : ""}`} disabled={!allDone} onClick={finish}>
              <Icon name="trophy" size={18} /> {allDone ? "Finish workout" : `${total - done} to go`}
            </button>
          </div>
        </div>
      </div>

      <Sheet open={ending} onClose={() => setEnding(false)} title={done > 0 ? "End workout early?" : "Workout options"}>
        <p className="muted" style={{ marginBottom: 18 }}>
          {done > 0
            ? `You've completed ${done} of ${total} exercises. Log what you did, or discard the session.`
            : "Nothing is checked yet. You can discard this workout and pick another."}
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          {done > 0 && (
            <button className="btn btn--primary btn--block" onClick={finish}>
              Log {done} completed {done === 1 ? "exercise" : "exercises"}
            </button>
          )}
          <button className="btn btn--ghost btn--block" onClick={discard}>
            <Icon name="trash" size={18} /> Discard workout
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setEnding(false)}>
            Keep going
          </button>
        </div>
      </Sheet>
      <AnimatePresence>
        {countdown && (
          <GoCountdown
            key="go"
            title={session.title}
            onDone={() => {
              setCountdown(false);
              actions.startTimer();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ExerciseRow({
  item,
  index,
  session,
  units,
  spinKey,
  onToggle,
  onSwap,
}: {
  item: SessionItem;
  index: number;
  session: ActiveSession;
  units: "lb" | "kg";
  spinKey: number;
  onToggle: (v: boolean) => void;
  onSwap: () => void;
}) {
  const nav = useNavigate();
  const ex = EXERCISE_MAP[item.exerciseId];
  const options = rerollOptions(session, index, sessionContext(session)).length;
  const grouped = item.slot.group ? session.items.filter((i) => i.slot.group === item.slot.group) : [];
  const group = grouped.length > 1 ? item.slot.group : undefined;
  const groupItems = group ? grouped : [];
  const gi = group ? groupItems.findIndex((i) => i.key === item.key) : -1;
  const logged = item.sets.length;
  return (
    <li
      className={`xrow ${item.done ? "is-done" : ""} ${group ? "is-grouped" : ""} ${gi === 0 ? "g-first" : ""} ${group && gi === groupItems.length - 1 ? "g-last" : ""}`}
    >
      <div className="xrow-node">
        {group ? (
          <span className="node node--group">
            {group}
            {gi + 1}
          </span>
        ) : (
          <span className="node">{item.done ? <Icon name="check" size={14} stroke={3} /> : index + 1}</span>
        )}
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={item.exerciseId}
          className="xrow-card"
          initial={{ rotateX: -80, opacity: 0, y: -8 }}
          animate={{ rotateX: 0, opacity: 1, y: 0 }}
          exit={{ rotateX: 80, opacity: 0, y: 8 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          onClick={() => nav(`/session/${item.key}`)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") nav(`/session/${item.key}`);
          }}
        >
          <ExerciseThumb id={ex.id} size={68} offset={index * 0.53} />
          <div className="xrow-body">
            <div className="xrow-slot">{item.slot.label}</div>
            <div className="xrow-name">{ex.name}</div>
            <div className="xrow-rx">
              <span className="rx-main display">
                {item.rx.sets} × {rangeText(item.rx)}
                {item.rx.kind === "time" && <small>s</small>}
              </span>
              <span className="rx-unit">
                {item.rx.kind === "time" ? "sets × sec" : "sets × reps"}
                {item.rx.perSide ? " · each side" : ""}
              </span>
            </div>
            <div className="xrow-tags">
              {item.rx.weight && (
                <span className="tag">
                  <Icon name="dumbbell" size={13} /> {toUnits(item.rx.weight, units)} {units}
                </span>
              )}
              {ex.band && (
                <span className="tag">
                  <BandDots type={ex.band.type} level={ex.band.level} />{" "}
                  {ex.band.type === "mini" ? bandName("mini", ex.band.level).hint : bandName("fabric", ex.band.level).level}
                </span>
              )}
              {logged > 0 && !item.done && (
                <span className="tag tag--live">
                  {logged}/{item.rx.sets} sets
                </span>
              )}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="xrow-actions">
        <RerollButton onClick={onSwap} disabled={options === 0 || item.done} spinKey={spinKey} />
        <Checkbox checked={item.done} onChange={onToggle} label={`Mark ${ex.name} done`} />
      </div>
    </li>
  );
}
