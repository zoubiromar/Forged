import { motion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import { useTodayPlan } from "../app/coach";
import { Figure } from "../anim/Figure";
import { EXERCISES, EXERCISE_MAP } from "../data/exercises";
import { ALL_TEMPLATES } from "../data/workouts";
import { estimateSeconds } from "../engine/generate";
import { weekStreak, workoutsThisWeek } from "../engine/stats";
import { addDays, dayKey, greeting, MONTHS, relativeDay, startOfWeek, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "../lib/dates";
import { useAccount } from "../auth/account";
import { isInProgress, useStore } from "../store/store";
import { openAccount } from "../ui/AccountSheet";
import { Icon, Logo } from "../ui/Icon";
import { Embers, ProgressRing, Stripes } from "../ui/kit";
import "../ui/account.css";
import "./home.css";

const cardMotion = {
  initial: { opacity: 0, y: 26, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1 },
};

export function HomePage() {
  const settings = useStore((s) => s.settings);
  const logs = useStore((s) => s.logs);
  const active = useStore((s) => s.active);
  const plan = useTodayPlan();
  const nav = useNavigate();
  const account = useAccount();
  const now = plan.now;
  const main = plan.session.items.find((i) => i.slot.role === "main") ?? plan.session.items[1] ?? plan.session.items[0];
  const mainEx = main ? EXERCISE_MAP[main.exerciseId] : EXERCISE_MAP[plan.top.template.cover];
  const minutes = Math.round(estimateSeconds(plan.session.items) / 60);
  const weekStart = startOfWeek(now, settings.weekStart);
  const trainedDays = new Set(logs.map((l) => l.date));
  const thisWeek = workoutsThisWeek(logs, now, settings.weekStart);
  const streak = weekStreak(logs, now, settings.weekStart, settings.weeklyGoal);
  const monthCount = logs.filter((l) => l.date.startsWith(dayKey(now).slice(0, 7))).length;
  const doneToday = plan.trainedToday.length > 0;
  const inProgress = isInProgress(active);
  const showcase = ["pullup", "hip-thrust", "db-incline-press"].map((id) => EXERCISE_MAP[id]);

  return (
    <div className="page home">
      <div className="home-fx">
        <Embers density={42} />
      </div>
      <header className="home-head">
        <div className="brand">
          <Logo size={36} />
          <span className="brand-name display">Forge</span>
        </div>
        <div className="home-head-actions">
          {account.status === "signed-out" && logs.length > 0 && (
            <motion.button
              className="backup-chip"
              onClick={() => openAccount("register")}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <Icon name="cloudOff" size={16} /> Not backed up
            </motion.button>
          )}
          <Link to="/settings" className="icon-btn" aria-label="Settings & themes">
            <Icon name="gear" />
          </Link>
        </div>
      </header>

      <motion.section className="home-hello" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <div className="eyebrow">
          {WEEKDAYS_LONG[now.getDay()]} · {MONTHS[now.getMonth()]} {now.getDate()}
        </div>
        <h1 className="display home-title">
          {greeting(now)}
          {settings.name ? <span className="accent">, {settings.name}</span> : <span className="accent">.</span>}
        </h1>
        <p className="home-sub">
          {doneToday ? (
            <>Workout logged today. Recovery is part of the program.</>
          ) : (
            <>
              Coach's call: <strong>{plan.top.template.name}</strong> — {plan.top.headline.toLowerCase()}.
            </>
          )}
        </p>
      </motion.section>

      {inProgress && active && (
        <motion.button className="resume" onClick={() => nav("/session")} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <span className="resume-pulse" />
          <span className="resume-text">
            <span className="eyebrow">
              {active.startedAt && Date.now() - active.startedAt > 12 * 3600 * 1000
                ? `Unfinished · started ${relativeDay(new Date(), new Date(active.startedAt))}`
                : "In progress"}
            </span>
            <strong>{active.title}</strong>
          </span>
          <span className="resume-count display">
            {active.items.filter((i) => i.done).length}/{active.items.length}
          </span>
          <Icon name="chevron" />
        </motion.button>
      )}

      <nav className="home-cards" aria-label="Main">
        <motion.div {...cardMotion} transition={{ delay: 0.05, type: "spring", stiffness: 160, damping: 20 }}>
          <Link to="/calendar" className="hcard hcard--calendar">
            <div className="hcard-top">
              <span className="hcard-icon">
                <Icon name="calendar" />
              </span>
              <span className="eyebrow">Calendar</span>
              <Icon name="chevron" className="hcard-arrow" />
            </div>
            <div className="mini-month" aria-hidden>
              {Array.from({ length: 35 }, (_, i) => {
                const first = new Date(now.getFullYear(), now.getMonth(), 1);
                const d = addDays(startOfWeek(first, settings.weekStart), i);
                const k = dayKey(d);
                const cls = `${d.getMonth() === now.getMonth() ? "" : "out"} ${trainedDays.has(k) ? "on" : ""} ${k === dayKey(now) ? "today" : ""}`;
                return <i key={k} className={cls} />;
              })}
            </div>
            <div className="hcard-body">
              <h2 className="display hcard-title">Your training log</h2>
              <div className="week-dots">
                {Array.from({ length: 7 }, (_, i) => {
                  const d = addDays(weekStart, i);
                  const k = dayKey(d);
                  const on = trainedDays.has(k);
                  const isToday = k === dayKey(now);
                  return (
                    <div key={k} className={`wd ${on ? "is-on" : ""} ${isToday ? "is-today" : ""}`}>
                      <span className="wd-dot">{on && <Icon name="check" size={14} stroke={3} />}</span>
                      <span className="wd-label">{WEEKDAYS_SHORT[d.getDay()][0]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="hcard-meta">
              <span>
                <strong>{thisWeek}</strong>/{settings.weeklyGoal} this week
              </span>
              <span>
                <Icon name="flame" size={15} /> <strong>{streak}</strong> wk streak
              </span>
              <span>
                <strong>{monthCount}</strong> this month
              </span>
            </div>
          </Link>
        </motion.div>

        <motion.div {...cardMotion} transition={{ delay: 0.12, type: "spring", stiffness: 160, damping: 20 }}>
          <Link to="/today" className={`hcard hcard--today ${doneToday ? "is-done" : ""}`}>
            <div className="hcard-glow" />
            <div className="hcard-top">
              <span className="hcard-icon">
                <Icon name="bolt" />
              </span>
              <span className="eyebrow">Today's workout</span>
              <Icon name="chevron" className="hcard-arrow" />
            </div>
            <div className="today-stage">
              {mainEx && <Figure anim={mainEx.anim} primary={mainEx.primary} secondary={mainEx.secondary} variant="card" label={mainEx.name} />}
            </div>
            <div className="hcard-body">
              <div className="today-row">
                <div>
                  <h2 className="display hcard-title hcard-title--xl">{doneToday ? "Done for today" : plan.top.template.name}</h2>
                  <p className="hcard-desc">{doneToday ? `${plan.trainedToday[0].title} is in the books.` : plan.top.template.tagline}</p>
                </div>
                <ProgressRing value={plan.top.readiness} size={62} stroke={5}>
                  <span className="ring-num display">{Math.round(plan.top.readiness * 100)}</span>
                </ProgressRing>
              </div>
            </div>
            <div className="hcard-meta">
              <span>
                <strong>{plan.session.items.length}</strong> exercises
              </span>
              <span>
                <Icon name="clock" size={15} /> ~<strong>{minutes}</strong> min
              </span>
              <span className="hcard-cta">
                {doneToday ? "Recovery plan" : "Let's go"} <Icon name="chevron" size={16} />
              </span>
            </div>
          </Link>
        </motion.div>

        <motion.div {...cardMotion} transition={{ delay: 0.19, type: "spring", stiffness: 160, damping: 20 }}>
          <Link to="/workouts" className="hcard hcard--library">
            <div className="hcard-top">
              <span className="hcard-icon">
                <Icon name="list" />
              </span>
              <span className="eyebrow">Select a workout</span>
              <Icon name="chevron" className="hcard-arrow" />
            </div>
            <div className="fan">
              {showcase.map((ex, i) => (
                <div key={ex.id} className={`fan-card fan-${i}`}>
                  <Figure anim={ex.anim} primary={ex.primary} secondary={ex.secondary} variant="thumb" offset={i * 0.7} label={ex.name} />
                </div>
              ))}
            </div>
            <div className="hcard-body">
              <h2 className="display hcard-title">Choose your fight</h2>
              <p className="hcard-desc">Splits, full body, HIIT, bands, mobility and more.</p>
            </div>
            <div className="hcard-meta">
              <span>
                <strong>{ALL_TEMPLATES.length}</strong> programs
              </span>
              <span>
                <strong>{EXERCISES.length}</strong> exercises
              </span>
              <span>
                <Stripes />
              </span>
            </div>
          </Link>
        </motion.div>
      </nav>
    </div>
  );
}
