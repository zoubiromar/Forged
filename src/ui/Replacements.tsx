import { motion } from "motion/react";
import { forwardRef } from "react";
import { GROUPS, MUSCLES } from "../data/muscles";
import type { Exercise } from "../data/types";
import { EquipmentGlyph } from "./equipment";
import { Icon } from "./Icon";
import { ExerciseThumb } from "./kit";
import "./replacements.css";

function levelTag(option: Exercise, current: Exercise): { text: string; tone: "easier" | "harder" | "same" } {
  if (option.level < current.level) return { text: "Easier", tone: "easier" };
  if (option.level > current.level) return { text: "Harder", tone: "harder" };
  return { text: "Same level", tone: "same" };
}

function muscles(ex: Exercise): string {
  const names = [...new Set(ex.primary.map((m) => GROUPS[MUSCLES[m].group].name))];
  return names.slice(0, 2).join(" · ");
}

/**
 * A row of exercises that could take this one's place. In a workout they all fit the same slot (same role and
 * movement pattern, so the order of the session holds); in the library they are simply similar moves.
 */
export const Replacements = forwardRef<
  HTMLElement,
  {
    title: string;
    hint: string;
    current: Exercise;
    options: Exercise[];
    onPick: (ex: Exercise) => void;
    highlight?: boolean;
  }
>(function Replacements({ title, hint, current, options, onPick, highlight }, ref) {
  if (options.length === 0) return null;
  return (
    <section ref={ref} className={`repl ${highlight ? "is-highlight" : ""}`} aria-label={title}>
      <div className="repl-head">
        <h3>
          <Icon name="swap" size={16} /> {title}
        </h3>
        <span className="faint">{hint}</span>
      </div>
      <div className="repl-row" role="list">
        {options.map((o, i) => {
          const tag = levelTag(o, current);
          return (
            <motion.button
              key={o.id}
              role="listitem"
              className="repl-card"
              onClick={() => onPick(o)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 6) * 0.04 }}
              aria-label={`Swap for ${o.name}`}
            >
              <ExerciseThumb id={o.id} size={0} className="repl-thumb" offset={i * 0.37} lazy />
              {i === 0 && <span className="repl-best">Best match</span>}
              <span className="repl-name">{o.name}</span>
              <span className="repl-muscles">{muscles(o)}</span>
              <span className="repl-meta">
                <span className={`repl-level repl-level--${tag.tone}`}>{tag.text}</span>
                <span className="repl-gear">
                  {o.equipment.length === 0 ? (
                    <EquipmentGlyph id="bodyweight" size={14} />
                  ) : (
                    o.equipment.map((q) => <EquipmentGlyph key={q} id={q} size={14} />)
                  )}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
});
