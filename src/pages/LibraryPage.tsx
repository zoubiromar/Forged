import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { createSession } from "../app/coach";
import { useOpenSession } from "../app/useOpenSession";
import { CATEGORY_OF, EXERCISES, EXERCISE_MAP, usesOnly } from "../data/exercises";
import { GROUPS, type GroupId } from "../data/muscles";
import type { EquipmentId, WorkoutTemplate } from "../data/types";
import { ALL_TEMPLATES, CATEGORY_LABEL } from "../data/workouts";
import { buildItems, estimateSeconds, templateFit, type TemplateFit } from "../engine/generate";
import { hashString } from "../engine/rng";
import { ALL_EQUIPMENT, equipmentSet, useStore } from "../store/store";
import { EQUIPMENT_INFO, EquipmentGlyph } from "../ui/equipment";
import { Icon } from "../ui/Icon";
import { ExerciseThumb, Segmented, TopBar } from "../ui/kit";
import "./library.css";

type Cat = WorkoutTemplate["category"] | "all";

const CATS: Cat[] = ["all", "split", "full", "upper", "lower", "arms", "core", "conditioning", "bands", "recovery"];

interface Meta {
  minutes: number;
  count: number;
  equipment: EquipmentId[];
  fit: TemplateFit;
}

function useTemplateMeta(): Record<string, Meta> {
  const settings = useStore((s) => s.settings);
  return useMemo(() => {
    const equipment = equipmentSet(settings);
    const out: Record<string, Meta> = {};
    for (const t of ALL_TEMPLATES) {
      const items = buildItems(t, { level: settings.level, length: settings.length, equipment, seed: hashString(t.id), jitter: 0 });
      const eq = new Set<EquipmentId>();
      for (const it of items) for (const q of EXERCISE_MAP[it.exerciseId].equipment) eq.add(q);
      out[t.id] = {
        minutes: Math.round(estimateSeconds(items) / 60),
        count: items.length,
        equipment: ALL_EQUIPMENT.filter((q) => eq.has(q)),
        fit: templateFit(t, equipment, settings.length),
      };
    }
    return out;
  }, [settings]);
}

export function LibraryPage() {
  const [tab, setTab] = useState<"workouts" | "exercises">("workouts");
  return (
    <div className="page library">
      <TopBar title="Select a workout" back="/" />
      <div className="lib-tabs">
        <Segmented
          className="libtab"
          value={tab}
          onChange={setTab}
          options={[
            { value: "workouts", label: `Workouts · ${ALL_TEMPLATES.length}` },
            { value: "exercises", label: `Exercises · ${EXERCISES.length}` },
          ]}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {tab === "workouts" ? <WorkoutList /> : <ExerciseBrowser />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function WorkoutList() {
  const [cat, setCat] = useState<Cat>("all");
  const [q, setQ] = useState("");
  const meta = useTemplateMeta();
  const { open, dialog } = useOpenSession();
  const list = ALL_TEMPLATES.filter(
    (t) =>
      (cat === "all" || t.category === cat) && (!q || `${t.name} ${t.tagline} ${t.description} ${t.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <>
      <div className="lib-search">
        <Icon name="search" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search workouts…" aria-label="Search workouts" />
      </div>
      <div className="chips-row" role="tablist">
        {CATS.map((c) => (
          <button key={c} className={`chip ${cat === c ? "chip--accent" : ""}`} onClick={() => setCat(c)} role="tab" aria-selected={cat === c}>
            {c === "all" ? "All" : CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <ul className="wlist">
        {list.map((t, i) => {
          const m = meta[t.id];
          return (
            <motion.li key={t.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.035 }}>
              <button className={`wrow ${m.fit.ratio < 0.6 ? "is-limited" : ""}`} onClick={() => open(createSession(t.id, "library"))}>
                <div className="wrow-art">
                  <ExerciseThumb id={t.cover} size={92} variant="thumb" offset={i * 0.41} lazy />
                  <span className="wrow-cat">{CATEGORY_LABEL[t.category]}</span>
                </div>
                <div className="wrow-body">
                  <div className="wrow-title">{t.name}</div>
                  <div className="wrow-tag">{t.tagline}</div>
                  <p className="wrow-desc">{t.description}</p>
                  {m.fit.missing.length > 0 && (
                    <div className={`wrow-gear ${m.fit.ratio < 0.6 ? "is-limited" : ""}`}>
                      <Icon name="info" size={13} />
                      {m.fit.ratio < 0.6 ? "Needs your " : "Adapted — no "}
                      {m.fit.missing.map((q) => EQUIPMENT_INFO[q].short.toLowerCase()).join(" or ")}
                    </div>
                  )}
                  <div className="wrow-meta">
                    <span>
                      <Icon name="clock" size={14} /> ~{m.minutes} min
                    </span>
                    <span>{m.count} moves</span>
                    {t.format !== "straight" && <span className="wrow-format">{t.format === "circuit" ? `Circuit ×${t.rounds}` : "Supersets"}</span>}
                    <span className="wrow-level" title={`Level ${t.level}`}>
                      {[1, 2, 3].map((l) => (
                        <i key={l} className={l <= t.level ? "on" : ""} />
                      ))}
                    </span>
                    <span className="wrow-eq">
                      {m.equipment.length === 0 ? (
                        <EquipmentGlyph id="bodyweight" size={16} />
                      ) : (
                        m.equipment.map((e) => <EquipmentGlyph key={e} id={e} size={16} />)
                      )}
                    </span>
                  </div>
                </div>
                <Icon name="chevron" className="wrow-arrow" />
              </button>
            </motion.li>
          );
        })}
        {list.length === 0 && <li className="empty">No workouts match “{q}”.</li>}
      </ul>
      {dialog}
    </>
  );
}

const FILTERS: (GroupId | "all")[] = ["all", "chest", "back", "shoulders", "biceps", "triceps", "core", "quads", "hamstrings", "glutes", "calves"];

function ExerciseBrowser() {
  const settings = useStore((s) => s.settings);
  const [group, setGroup] = useState<GroupId | "all">("all");
  const [q, setQ] = useState("");
  const [eq, setEq] = useState<EquipmentId | "bodyweight" | "all">("all");
  const available = equipmentSet(settings);
  const list = EXERCISES.filter((e) => {
    if (group !== "all" && !e.primary.some((m) => GROUPS[group].muscles.includes(m))) return false;
    if (eq === "bodyweight" && e.equipment.length > 0) return false;
    if (eq !== "all" && eq !== "bodyweight" && !e.equipment.includes(eq)) return false;
    if (q && !`${e.name} ${e.short}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  return (
    <>
      <div className="lib-search">
        <Icon name="search" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search exercises…" aria-label="Search exercises" />
      </div>
      <div className="chips-row">
        {FILTERS.map((g) => (
          <button key={g} className={`chip ${group === g ? "chip--accent" : ""}`} onClick={() => setGroup(g)}>
            {g === "all" ? "All muscles" : GROUPS[g].name}
          </button>
        ))}
      </div>
      <div className="chips-row">
        {(["all", "bodyweight", ...ALL_EQUIPMENT] as const).map((k) => (
          <button key={k} className={`chip ${eq === k ? "chip--accent" : ""}`} onClick={() => setEq(k)}>
            {k !== "all" && <EquipmentGlyph id={k} size={14} />}
            {k === "all"
              ? "Any gear"
              : k === "bodyweight"
                ? "Bodyweight"
                : k === "miniband"
                  ? "Mini bands"
                  : k === "hipband"
                    ? "Hip bands"
                    : k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      <div className="exgrid">
        {list.map((e, i) => (
          <Link key={e.id} to={`/exercise/${e.id}`} className={`excard ${usesOnly(e, available) ? "" : "is-off"}`}>
            <ExerciseThumb id={e.id} size={0} className="excard-thumb" offset={i * 0.23} lazy />
            <div className="excard-cat">{CATEGORY_OF[e.id]}</div>
            <div className="excard-name">{e.name}</div>
            <div className="excard-eq">
              {e.equipment.length === 0 ? <EquipmentGlyph id="bodyweight" size={14} /> : e.equipment.map((q) => <EquipmentGlyph key={q} id={q} size={14} />)}
            </div>
          </Link>
        ))}
      </div>
      {list.length === 0 && <p className="empty">Nothing matches those filters.</p>}
    </>
  );
}
