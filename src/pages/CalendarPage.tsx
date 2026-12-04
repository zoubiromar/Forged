import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { GROUPS, MUSCLES, type GroupId } from "../data/muscles";
import { rankTemplates } from "../engine/coach";
import { toUnits } from "../engine/progression";
import { lastWeeks, logsByDay, personalBests, totals, weekStreak } from "../engine/stats";
import { EXERCISE_MAP } from "../data/exercises";
import { BADGES } from "../engine/badges";
import { Medal } from "../ui/Medal";
import { addDays, dayKey, formatDuration, MONTHS, parseDay, startOfWeek, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "../lib/dates";
import { actions, equipmentSet, useStore } from "../store/store";
import type { WorkoutLog } from "../store/types";
import { Icon } from "../ui/Icon";
import { ExerciseThumb, Sheet, Stat, TopBar } from "../ui/kit";
import { MuscleMap } from "../ui/MuscleMap";
import { musclesFromLoad } from "./SummaryPage";
import "./calendar.css";

const FEEL_LABEL = ["", "Easy", "Good", "Solid", "Hard", "Brutal"];

export function CalendarPage() {
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const [params, setParams] = useSearchParams();
  const today = new Date();
  const todayKey = dayKey(today);
  const selected = params.get("d") ?? todayKey;
  const selDate = parseDay(selected);
  const [month, setMonth] = useState(() => new Date(selDate.getFullYear(), selDate.getMonth(), 1));
  const byDay = useMemo(() => logsByDay(logs), [logs]);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const monthLogs = logs.filter((l) => l.date.startsWith(monthKey));
  const all = totals(logs);
  const streak = weekStreak(logs, today, settings.weekStart, settings.weeklyGoal);

  const gridStart = startOfWeek(month, settings.weekStart);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weekdays = Array.from({ length: 7 }, (_, i) => WEEKDAYS_SHORT[(i + settings.weekStart) % 7]);

  const select = (k: string) => setParams({ d: k }, { replace: true });
  const shiftMonth = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  const groupCounts = useMemo(() => {
    const out: Partial<Record<GroupId, number>> = {};
    for (const l of monthLogs) for (const g of l.focus) out[g] = (out[g] ?? 0) + 1;
    return (Object.entries(out) as [GroupId, number][]).sort((a, b) => b[1] - a[1]);
  }, [monthLogs]);

  return (
    <div className="page calendar">
      <TopBar title="Calendar" back="/" />
      <section className="cal-stats">
        <Stat value={monthLogs.length} label="This month" accent />
        <Stat
          value={
            <>
              <Icon name="flame" size={26} /> {streak}
            </>
          }
          label="Week streak"
        />
        <Stat value={all.workouts} label="All time" />
        <Stat value={Math.round(all.seconds / 3600)} label="Hours" />
      </section>

      <div className="cal-layout">
        <section className="card cal">
          <div className="cal-head">
            <button className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              <Icon name="back" />
            </button>
            <AnimatePresence mode="wait">
              <motion.h2
                key={monthKey}
                className="display cal-month"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                {MONTHS[month.getMonth()]} <span className="faint">{month.getFullYear()}</span>
              </motion.h2>
            </AnimatePresence>
            <button className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month">
              <Icon name="chevron" />
            </button>
          </div>
          <div className="cal-week">
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={monthKey}
              className="cal-grid"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {cells.map((d, i) => {
                const k = dayKey(d);
                const dayLogs = byDay.get(k) ?? [];
                const inMonth = d.getMonth() === month.getMonth();
                const sets = dayLogs.reduce((a, l) => a + l.totalSets, 0);
                const intensity = dayLogs.length ? 0.45 + 0.55 * Math.min(1, sets / 26) : 0;
                const pr = dayLogs.some((l) => l.prs.length > 0);
                return (
                  <motion.button
                    key={k}
                    className={`cell ${inMonth ? "" : "is-out"} ${dayLogs.length ? "is-on" : ""} ${k === todayKey ? "is-today" : ""} ${k === selected ? "is-sel" : ""}`}
                    style={{ ["--int" as string]: intensity }}
                    onClick={() => select(k)}
                    initial={dayLogs.length ? { scale: 0.6, opacity: 0 } : false}
                    animate={{ scale: 1, opacity: inMonth ? 1 : 0.35 }}
                    transition={{ delay: dayLogs.length ? 0.012 * i : 0, type: "spring", stiffness: 300, damping: 20 }}
                    aria-label={`${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()}${dayLogs.length ? `, ${dayLogs.map((l) => l.title).join(", ")}` : ""}`}
                  >
                    <span className="cell-n">{d.getDate()}</span>
                    {dayLogs.length > 0 && (
                      <span className="cell-label">
                        {dayLogs[0].focus
                          .map((g) => GROUPS[g].short)
                          .slice(0, 2)
                          .join(" · ") || "Mobility"}
                      </span>
                    )}
                    {dayLogs.length > 1 && <span className="cell-badge">{dayLogs.length}</span>}
                    {pr && <Icon name="sparkle" size={11} className="cell-pr" />}
                  </motion.button>
                );
              })}
            </motion.div>
          </AnimatePresence>
          <div className="cal-foot">
            <button
              className="chip"
              onClick={() => {
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                select(todayKey);
              }}
            >
              Today
            </button>
            <span className="cal-legend">
              <i style={{ ["--int" as string]: 0.45 }} /> light <i style={{ ["--int" as string]: 1 }} /> big session <Icon name="sparkle" size={12} /> PR
            </span>
          </div>
        </section>

        <DayPanel dateKey={selected} logs={byDay.get(selected) ?? []} />

        <Progress />
        <Trophies />

        {monthLogs.length > 0 && (
          <section className="card month-mix">
            <div className="section-title" style={{ marginTop: 4 }}>
              <h2>{MONTHS[month.getMonth()]} breakdown</h2>
              <span className="faint">{monthLogs.length} sessions</span>
            </div>
            <div className="mix">
              {groupCounts.map(([g, n]) => (
                <div key={g} className="mix-row">
                  <span>{GROUPS[g].name}</span>
                  <span className="mix-bar">
                    <motion.i initial={{ width: 0 }} animate={{ width: `${(n / groupCounts[0][1]) * 100}%` }} />
                  </span>
                  <span className="mix-n">{n}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function DayPanel({ dateKey, logs }: { dateKey: string; logs: WorkoutLog[] }) {
  const all = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const [confirm, setConfirm] = useState<WorkoutLog | null>(null);
  const d = parseDay(dateKey);
  const today = dayKey(new Date());
  const future = dateKey > today;
  const forecast = useMemo(() => {
    if (!future && !(dateKey === today && logs.length === 0)) return null;
    const at = new Date(d);
    at.setHours(17, 0, 0, 0);
    return rankTemplates({ logs: all, now: at, level: settings.level, length: settings.length, equipment: equipmentSet(settings) })[0];
  }, [future, dateKey, today, logs.length, all, settings, d]);

  return (
    <section className="card day">
      <div className="day-head">
        <div>
          <div className="eyebrow">{dateKey === today ? "Today" : WEEKDAYS_LONG[d.getDay()]}</div>
          <h2 className="display day-title">
            {MONTHS[d.getMonth()]} {d.getDate()}
          </h2>
        </div>
        {logs.length > 0 && (
          <span className="chip chip--accent">
            <Icon name="check" size={14} stroke={3} /> {logs.length > 1 ? `${logs.length} sessions` : "Trained"}
          </span>
        )}
      </div>
      {logs.length === 0 && (
        <div className="rest-day">
          <Icon name={future ? "target" : "moon"} size={28} />
          <div>
            <strong>{future ? "Not trained yet" : dateKey === today ? "No workout yet today" : "Rest day"}</strong>
            {forecast ? (
              <p>
                Coach forecast: <span className="accent">{forecast.template.name}</span>
                {forecast.reasons[0] ? ` — ${forecast.reasons[0].charAt(0).toLowerCase()}${forecast.reasons[0].slice(1)}` : ""}
              </p>
            ) : (
              <p>Recovery days are when you actually get stronger.</p>
            )}
            {dateKey === today && (
              <Link to="/today" className="btn btn--primary" style={{ marginTop: 10, height: 44 }}>
                <Icon name="bolt" size={16} /> Today's workout
              </Link>
            )}
          </div>
        </div>
      )}
      <AnimatePresence initial={false}>
        {logs.map((l) => (
          <motion.article key={l.id} className="log" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
            <LogCard log={l} units={settings.units} onDelete={() => setConfirm(l)} />
          </motion.article>
        ))}
      </AnimatePresence>
      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title="Delete this workout?">
        <p className="muted" style={{ marginBottom: 16 }}>
          {confirm?.title} will be removed from your calendar and the coach will forget it happened.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          <button
            className="btn btn--primary btn--block"
            onClick={() => {
              if (confirm) actions.deleteLog(confirm.id);
              setConfirm(null);
            }}
          >
            <Icon name="trash" size={18} /> Delete
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setConfirm(null)}>
            Keep it
          </button>
        </div>
      </Sheet>
    </section>
  );
}

function LogCard({ log, units, onDelete }: { log: WorkoutLog; units: "lb" | "kg"; onDelete: () => void }) {
  const [open, setOpen] = useState(true);
  const { primary, secondary } = musclesFromLoad(log.load);
  const time = new Date(log.startedAt);
  const mins = Math.max(1, Math.round((log.finishedAt - log.startedAt) / 60000));
  return (
    <>
      <button className="log-head" onClick={() => setOpen((o) => !o)}>
        <ExerciseThumb id={log.exercises.find((e) => e.role === "main")?.exerciseId ?? log.exercises[0]?.exerciseId ?? "pushup"} size={56} />
        <div className="log-title">
          <strong>{log.title}</strong>
          <small>
            {time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {formatDuration(mins * 60)}
            {log.feel ? ` · felt ${FEEL_LABEL[log.feel].toLowerCase()}` : ""}
          </small>
        </div>
        <Icon name="chevronDown" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .3s" }} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="log-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div className="log-stats">
              <span>
                <strong>{log.exercises.length}</strong> exercises
              </span>
              <span>
                <strong>{log.totalSets}</strong> sets
              </span>
              <span>
                <strong>{log.totalReps}</strong> reps
              </span>
              {log.volume > 0 && (
                <span>
                  <strong>{toUnits(log.volume, units).toLocaleString()}</strong> {units}
                </span>
              )}
            </div>
            <div className="log-grid">
              <MuscleMap primary={primary} secondary={secondary} compact />
              <ul className="log-ex">
                {log.exercises.map((e, i) => (
                  <li key={i}>
                    <span className={`log-dot ${e.completed ? "on" : ""}`} />
                    <span className="log-ex-name">
                      {e.name}
                      {log.prs.includes(e.exerciseId) && <Icon name="sparkle" size={12} className="accent" />}
                    </span>
                    <span className="log-ex-sets">
                      {e.sets.length}×{e.sets[0]?.reps}
                      {e.rx.kind === "time" ? "s" : ""}
                      {e.sets[0]?.weight ? ` @${toUnits(e.sets[0].weight, units)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="log-muscles">
              {primary.slice(0, 6).map((m) => (
                <span key={m} className="chip chip--soft">
                  {MUSCLES[m].name}
                </span>
              ))}
            </div>
            <div className="log-actions">
              <Link to={`/summary/${log.id}`} className="chip">
                <Icon name="trophy" size={14} /> Summary
              </Link>
              <button className="chip" onClick={onDelete}>
                <Icon name="trash" size={14} /> Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Progress() {
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const weeks = lastWeeks(logs, new Date(), settings.weekStart, 8);
  const bests = personalBests(logs, 6);
  const max = Math.max(settings.weeklyGoal + 1, ...weeks.map((w) => w.sessions));
  if (logs.length === 0) return null;
  return (
    <section className="card progress">
      <div className="section-title" style={{ marginTop: 4 }}>
        <h2>Last 8 weeks</h2>
        <span className="faint">goal {settings.weeklyGoal}/week</span>
      </div>
      <div className="bars">
        <div className="bars-plot">
          <div className="bars-goal" style={{ bottom: `${(settings.weeklyGoal / max) * 100}%` }} />
          {weeks.map((w, i) => (
            <div key={i} className={`bar ${w.sessions >= settings.weeklyGoal ? "is-hit" : ""}`}>
              <motion.i
                initial={{ height: 0 }}
                animate={{ height: `${(w.sessions / max) * 100}%` }}
                transition={{ delay: i * 0.05, type: "spring", stiffness: 140, damping: 18 }}
              >
                {w.sessions > 0 && <span className="bar-n">{w.sessions}</span>}
              </motion.i>
            </div>
          ))}
        </div>
        <div className="bars-labels">
          {weeks.map((w, i) => (
            <small key={i}>
              {MONTHS[w.start.getMonth()].slice(0, 3)} {w.start.getDate()}
            </small>
          ))}
        </div>
      </div>
      {bests.length > 0 && (
        <>
          <div className="section-title">
            <h2>Personal bests</h2>
          </div>
          <ul className="bests">
            {bests.map((b, i) => (
              <li key={b.exerciseId}>
                <span className="best-rank display">{i + 1}</span>
                <span className="best-name">{EXERCISE_MAP[b.exerciseId]?.name}</span>
                <span className="best-val display">
                  {toUnits(b.weight, settings.units)}
                  <small>{settings.units}</small> × {b.reps}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Trophies() {
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const rows = BADGES.map((b) => {
    const [cur, target] = b.progress(logs, settings);
    return { b, cur: Math.min(cur, target), target, earned: cur >= target };
  });
  const earned = rows.filter((r) => r.earned).length;
  return (
    <section className="card trophies">
      <div className="section-title" style={{ marginTop: 4 }}>
        <h2>Trophies</h2>
        <span className="faint">
          {earned}/{rows.length} earned
        </span>
      </div>
      <div className="trophy-grid">
        {rows.map(({ b, cur, target, earned: on }) => (
          <div key={b.id} className={`trophy ${on ? "is-on" : ""}`} title={b.desc}>
            <Medal icon={b.icon} earned={on} size={50} />
            <strong>{b.name}</strong>
            <small>{on ? b.desc : target > 1 ? `${cur.toLocaleString()} / ${target.toLocaleString()}` : b.desc}</small>
            {!on && target > 1 && (
              <span className="trophy-bar">
                <i style={{ width: `${(cur / target) * 100}%` }} />
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
