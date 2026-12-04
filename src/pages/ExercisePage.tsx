import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { sessionContext } from "../app/coach";
import { Figure } from "../anim/Figure";
import { CATEGORY_OF, EXERCISE_MAP } from "../data/exercises";
import { MUSCLES } from "../data/muscles";
import type { Exercise, Prescription } from "../data/types";
import { TEMPLATE_MAP } from "../data/workouts";
import { prescribe, reroll } from "../engine/generate";
import { DB_MAX, DB_MIN, DB_STEP, lastPerformance, suggestWeight, toUnits } from "../engine/progression";
import { clock, parseDay, relativeDay } from "../lib/dates";
import { haptic, sound } from "../lib/feedback";
import { actions, equipmentSet, useStore } from "../store/store";
import type { SessionItem, SetLog } from "../store/types";
import { BandDots, EQUIPMENT_INFO, EquipmentGlyph, FABRIC_BAND_LEVELS, MINI_BAND_LEVELS } from "../ui/equipment";
import { formatRx, repsText, restText } from "../ui/format";
import { Icon } from "../ui/Icon";
import { ExerciseThumb, IconButton, ProgressRing, TopBar, toast } from "../ui/kit";
import { MuscleMap } from "../ui/MuscleMap";
import "./exercise.css";

export function ExercisePage() {
  const { key, id } = useParams();
  const active = useStore((s) => s.active);
  const settings = useStore((s) => s.settings);
  const logs = useStore((s) => s.logs);
  const nav = useNavigate();
  const itemIndex = key && active ? active.items.findIndex((i) => i.key === key) : -1;
  const item = itemIndex >= 0 && active ? active.items[itemIndex] : null;
  const ex: Exercise | undefined = item ? EXERCISE_MAP[item.exerciseId] : id ? EXERCISE_MAP[id] : undefined;

  const standaloneRx = useMemo<Prescription | null>(() => {
    if (!ex) return null;
    return prescribe(ex, { role: ex.roles[0], label: "", patterns: [ex.pattern] }, { level: settings.level, length: settings.length, equipment: equipmentSet(settings), seed: 1, jitter: 0, logs });
  }, [ex, settings, logs]);

  if (!ex) {
    return (
      <div className="page">
        <TopBar title="Exercise" back="/session" />
        <div className="empty-state card">
          <h2 className="display">Exercise not found</h2>
          <Link className="btn btn--primary" to="/session">
            Back to workout
          </Link>
        </div>
      </div>
    );
  }

  const rx = item?.rx ?? standaloneRx!;
  const next = active && itemIndex >= 0 ? active.items.slice(itemIndex + 1).find((i) => !i.done) : undefined;
  const last = lastPerformance(ex.id, logs);
  const weightInfo = ex.load && ex.equipment.includes("dumbbell") ? suggestWeight(ex, rx, settings.level, logs) : null;

  const swap = () => {
    if (!active || itemIndex < 0) return;
    const template = TEMPLATE_MAP[active.templateId];
    const updated = reroll(active, itemIndex, sessionContext(active), template);
    if (updated.items[itemIndex].exerciseId === active.items[itemIndex].exerciseId) {
      toast("No other exercise fits this slot");
      return;
    }
    actions.setActive(updated);
    toast(`Swapped for ${EXERCISE_MAP[updated.items[itemIndex].exerciseId].name}`);
  };

  return (
    <div className="page exercise">
      <TopBar
        title={item ? item.slot.label : CATEGORY_OF[ex.id]}
        sub={item && active ? `${itemIndex + 1} of ${active.items.length} · ${active.title}` : "Exercise library"}
        back={item ? "/session" : true}
        right={item && !item.done ? <IconButton icon="reroll" label="Swap exercise" onClick={swap} /> : undefined}
      />
      <div className="ex-layout">
        <div className="ex-left">
          <Stage ex={ex} key={ex.id} />
        </div>
        <div className="ex-right">
          <AnimatePresence mode="wait">
            <motion.div key={ex.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="ex-head">
                <div className="eyebrow">
                  {CATEGORY_OF[ex.id]} · {ex.mechanics} · level {ex.level}
                </div>
                <h1 className="display ex-title">{ex.name}</h1>
                <p className="ex-short">{ex.short}</p>
                <div className="ex-gear">
                  {ex.equipment.length === 0 ? (
                    <span className="chip">
                      <EquipmentGlyph id="bodyweight" size={14} /> Bodyweight
                    </span>
                  ) : (
                    ex.equipment.map((q) => (
                      <span key={q} className="chip">
                        <EquipmentGlyph id={q} size={14} /> {EQUIPMENT_INFO[q].short}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {item && active ? (
                <SetTracker item={item} index={itemIndex} ex={ex} units={settings.units} autoRest={settings.autoRest} weightNote={weightInfo?.note} onNext={() => nav(next ? `/session/${next.key}` : "/session")} nextName={next ? EXERCISE_MAP[next.exerciseId].name : undefined} />
              ) : (
                <div className="card rx-card">
                  <div className="rx-big display">{formatRx(rx)}</div>
                  <div className="muted">
                    Suggested {rx.kind === "time" ? "holds" : "sets × reps"}
                    {rx.perSide ? " · each side" : ""} · {restText(rx.rest)}
                  </div>
                  {weightInfo && (
                    <div className="rx-weight">
                      <Icon name="dumbbell" size={16} /> Start around <strong>{toUnits(weightInfo.weight, settings.units)} {settings.units}</strong>
                    </div>
                  )}
                </div>
              )}

              {ex.band && (
                <div className="band-card card">
                  <BandDots type={ex.band.type} level={ex.band.level} />
                  <span>
                    Use the <strong>{ex.band.type === "mini" ? MINI_BAND_LEVELS[ex.band.level - 1] : FABRIC_BAND_LEVELS[ex.band.level - 1]}</strong> {ex.band.type === "mini" ? "Gritin mini loop" : "Polygon hip band"}. Go one level up when 20 reps feel easy.
                  </span>
                </div>
              )}

              {ex.setup && (
                <div className="setup card">
                  <div className="eyebrow">Setup</div>
                  <p>{ex.setup}</p>
                </div>
              )}

              <section className="ex-sec">
                <h3>How to do it</h3>
                <ol className="steps">
                  {ex.steps.map((s, i) => (
                    <li key={i}>
                      <span className="step-n display">{i + 1}</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="ex-sec">
                <h3>Coach's cues</h3>
                <div className="cues">
                  {ex.cues.map((c) => (
                    <span key={c} className="cue">
                      <Icon name="sparkle" size={14} /> {c}
                    </span>
                  ))}
                </div>
              </section>

              <section className="ex-sec">
                <h3>Avoid</h3>
                <ul className="mistakes">
                  {ex.mistakes.map((m) => (
                    <li key={m}>
                      <Icon name="close" size={14} stroke={2.4} /> {m}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="ex-sec">
                <h3>Muscles worked</h3>
                <div className="ex-muscles card">
                  <MuscleMap primary={ex.primary} secondary={ex.secondary} />
                  <div className="mus-legend">
                    {ex.primary.map((m) => (
                      <span key={m} className="chip chip--accent">
                        {MUSCLES[m].name}
                      </span>
                    ))}
                    {ex.secondary.map((m) => (
                      <span key={m} className="chip">
                        {MUSCLES[m].name}
                      </span>
                    ))}
                  </div>
                </div>
              </section>

              {last && (
                <section className="ex-sec">
                  <h3>Last time</h3>
                  <div className="card history">
                    <div className="faint">{relativeDay(new Date(), parseDay(last.date))}</div>
                    <div className="hist-sets">
                      {last.sets.map((s, i) => (
                        <span key={i} className="hist-set">
                          {s.reps}
                          {rx.kind === "time" ? "s" : ""}
                          {s.weight ? <small> × {toUnits(s.weight, settings.units)}</small> : null}
                        </span>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Stage({ ex }: { ex: Exercise }) {
  const showPaths = useStore((s) => s.settings.showPaths);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [reps, setReps] = useState(0);
  const [phase, setPhase] = useState<"hold" | "effort" | "return">("hold");
  const speeds = [0.5, 1, 1.5];
  return (
    <div className="stage-wrap">
    <div className={`stage ${showPaths ? "" : "no-path"}`}>
      <div className="stage-fig">
        <Figure anim={ex.anim} primary={ex.primary} secondary={ex.secondary} variant="large" playing={playing} speed={speed} onRep={setReps} onPhase={(p) => setPhase(p)} label={`${ex.name} animation`} />
      </div>
      <div className="stage-hud">
        <div className={`phase-pill ph-${phase}`}>{phase === "effort" ? "Drive" : phase === "return" ? "Control" : "Hold"}</div>
        <div className="rep-count">
          <span className="display">{reps}</span>
          <small>reps</small>
        </div>
      </div>
    </div>
      <div className="stage-controls">
        <button className="stage-btn" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>
          <Icon name={playing ? "pause" : "play"} size={18} />
        </button>
        <button
          className="stage-btn stage-speed"
          onClick={() => setSpeed((s) => speeds[(speeds.indexOf(s) + 1) % speeds.length])}
          aria-label="Change speed"
        >
          {speed}×
        </button>
        <button className={`stage-btn ${showPaths ? "is-on" : ""}`} onClick={() => actions.updateSettings({ showPaths: !showPaths })} aria-label="Toggle movement path">
          <Icon name="path" size={18} />
        </button>
        <span className="stage-legend">
          <i className="lg-p" /> working <i className="lg-s" /> assisting
        </span>
      </div>
    </div>
  );
}

function Stepper({ value, onChange, step, min, max, label, suffix }: { value: number; onChange: (v: number) => void; step: number; min: number; max: number; label: string; suffix?: string }) {
  return (
    <div className="stepper">
      <div className="stepper-label">{label}</div>
      <div className="stepper-row">
        <button onClick={() => onChange(Math.max(min, +(value - step).toFixed(1)))} aria-label={`Less ${label}`}>
          <Icon name="minus" size={18} />
        </button>
        <span className="stepper-val display">
          {value}
          {suffix && <small>{suffix}</small>}
        </span>
        <button onClick={() => onChange(Math.min(max, +(value + step).toFixed(1)))} aria-label={`More ${label}`}>
          <Icon name="plus" size={18} />
        </button>
      </div>
    </div>
  );
}

function SetTracker({
  item,
  index,
  ex,
  units,
  autoRest,
  weightNote,
  onNext,
  nextName,
}: {
  item: SessionItem;
  index: number;
  ex: Exercise;
  units: "lb" | "kg";
  autoRest: boolean;
  weightNote?: string;
  onNext: () => void;
  nextName?: string;
}) {
  const rx = item.rx;
  const isTime = rx.kind === "time";
  const lastSet = item.sets[item.sets.length - 1];
  const [reps, setReps] = useState<number>(lastSet?.reps ?? (isTime ? rx.reps[1] : rx.reps[1]));
  const [weight, setWeight] = useState<number>(lastSet?.weight ?? rx.weight ?? 0);
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [work, setWork] = useState<{ end: number; total: number } | null>(null);
  const setsDone = item.sets.length;
  const complete = item.done || setsDone >= rx.sets;

  const log = (r: number) => {
    const s: SetLog = { reps: r, at: Date.now() };
    if (rx.weight !== undefined) s.weight = weight;
    const willComplete = setsDone + 1 >= rx.sets;
    actions.updateActive((a) => ({
      ...a,
      startedAt: a.startedAt ?? Date.now(),
      items: a.items.map((it, i) => (i === index ? { ...it, sets: [...it.sets, s], done: willComplete ? true : it.done } : it)),
    }));
    haptic(willComplete ? [20, 40, 40] : 14);
    if (willComplete) {
      sound.check();
      toast(`${ex.name} complete`);
      setRest(null);
    } else if (autoRest) {
      setRest({ end: Date.now() + rx.rest * 1000, total: rx.rest });
    }
  };

  const undo = () => {
    actions.updateActive((a) => ({ ...a, items: a.items.map((it, i) => (i === index ? { ...it, sets: it.sets.slice(0, -1), done: false } : it)) }));
  };

  return (
    <div className="tracker card">
      <div className="tracker-head">
        <div>
          <div className="rx-big display">{formatRx(rx)}</div>
          <div className="muted tracker-sub">
            {isTime ? "sets × seconds" : "sets × reps"}
            {rx.perSide ? " · each side" : ""} · {restText(rx.rest)}
          </div>
        </div>
        <ProgressRing value={Math.min(1, setsDone / rx.sets)} size={58} stroke={5}>
          <span className="display" style={{ fontSize: 20 }}>
            {setsDone}/{rx.sets}
          </span>
        </ProgressRing>
      </div>
      {weightNote && (
        <div className="coach-note">
          <Icon name="bolt" size={16} /> {weightNote}
        </div>
      )}
      <div className="set-bubbles">
        {Array.from({ length: rx.sets }, (_, i) => {
          const s = item.sets[i];
          return (
            <motion.div key={i} className={`bubble ${s ? "is-on" : i === setsDone ? "is-next" : ""}`} layout>
              <span className="bubble-n">Set {i + 1}</span>
              <span className="bubble-v display">
                {s ? (
                  <>
                    {s.reps}
                    {isTime ? "s" : ""}
                    {s.weight ? <small>×{toUnits(s.weight, units)}</small> : null}
                  </>
                ) : (
                  repsText(rx)
                )}
              </span>
            </motion.div>
          );
        })}
      </div>

      {!complete ? (
        <>
          <div className="steppers">
            <Stepper value={reps} onChange={setReps} step={isTime ? 5 : 1} min={1} max={isTime ? 180 : 60} label={isTime ? "Seconds" : "Reps"} suffix={isTime ? "s" : undefined} />
            {rx.weight !== undefined && <Stepper value={weight} onChange={setWeight} step={DB_STEP} min={DB_MIN} max={DB_MAX} label={`Weight (lb)`} />}
          </div>
          {isTime ? (
            <button
              className="btn btn--primary btn--block log-btn"
              onClick={() => {
                sound.go();
                setRest(null);
                setWork({ end: Date.now() + reps * 1000, total: reps });
              }}
            >
              <Icon name="timer" size={18} /> Start {reps}s {rx.perSide ? "(per side)" : ""} — set {setsDone + 1}
            </button>
          ) : (
            <button className="btn btn--primary btn--block log-btn" onClick={() => log(reps)}>
              <Icon name="check" size={18} stroke={2.6} /> Log set {setsDone + 1}
              {rx.perSide ? " (both sides)" : ""}
            </button>
          )}
          <div className="tracker-links">
            {setsDone > 0 && (
              <button onClick={undo} className="link-btn">
                Undo last set
              </button>
            )}
            <button
              className="link-btn"
              onClick={() => {
                actions.updateActive((a) => ({ ...a, startedAt: a.startedAt ?? Date.now(), items: a.items.map((it, i) => (i === index ? { ...it, done: true } : it)) }));
                sound.check();
                toast(`${ex.name} checked off`);
              }}
            >
              Mark all sets done
            </button>
          </div>
        </>
      ) : (
        <div className="complete">
          <div className="complete-badge">
            <Icon name="check" size={20} stroke={3} /> Exercise complete
          </div>
          <button className="btn btn--primary btn--block" onClick={onNext}>
            {nextName ? (
              <>
                Next: {nextName} <Icon name="chevron" size={18} />
              </>
            ) : (
              <>
                Back to workout <Icon name="chevron" size={18} />
              </>
            )}
          </button>
          <button className="link-btn" onClick={undo}>
            Undo last set
          </button>
        </div>
      )}

      <AnimatePresence>{work && <WorkTimer key="work" end={work.end} total={work.total} onDone={() => {
        setWork(null);
        sound.go();
        log(reps);
      }} onCancel={() => setWork(null)} />}</AnimatePresence>
      <AnimatePresence>{rest && !work && <RestTimer key="rest" end={rest.end} total={rest.total} onDone={() => setRest(null)} onAdd={(s) => setRest((r) => (r ? { end: r.end + s * 1000, total: r.total + s } : r))} nextThumb={ex.id} />}</AnimatePresence>
    </div>
  );
}

function useCountdown(end: number, onDone: () => void) {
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

function RestTimer({ end, total, onDone, onAdd, nextThumb }: { end: number; total: number; onDone: () => void; onAdd: (s: number) => void; nextThumb: string }) {
  const left = useCountdown(end, () => {
    sound.go();
    onDone();
  });
  return (
    <motion.div className="timer-sheet" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
      <ProgressRing value={left / total} size={76} stroke={6}>
        <span className="display timer-num">{clock(left)}</span>
      </ProgressRing>
      <div className="timer-text">
        <div className="eyebrow">Rest</div>
        <strong>Breathe. Next set when the ring empties.</strong>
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

function WorkTimer({ end, total, onDone, onCancel }: { end: number; total: number; onDone: () => void; onCancel: () => void }) {
  const left = useCountdown(end, onDone);
  return (
    <motion.div className="timer-sheet timer-sheet--work" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}>
      <ProgressRing value={1 - left / total} size={76} stroke={6}>
        <span className="display timer-num">{Math.ceil(left)}</span>
      </ProgressRing>
      <div className="timer-text">
        <div className="eyebrow">Hold it</div>
        <strong>Stay tight — the set logs itself at zero.</strong>
      </div>
      <div className="timer-actions">
        <button className="chip" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </motion.div>
  );
}
