import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Figure } from "../anim/Figure";
import { EXERCISES, EXERCISE_MAP } from "../data/exercises";
import type { Level } from "../data/types";
import { isCloudConfigured } from "../lib/supabase";
import { actions, ALL_EQUIPMENT, getState, parseBackup, useStore } from "../store/store";
import { AccountForm, accountMessage } from "./AccountForm";
import { EQUIPMENT_INFO, EquipmentGlyph } from "./equipment";
import { Icon, Logo } from "./Icon";
import { toast } from "./kit";
import "./onboarding.css";

const LEVELS: { v: Level; name: string; text: string }[] = [
  { v: 1, name: "Beginner", text: "New to lifting or coming back after a long break. Safer variations, more rest." },
  { v: 2, name: "Intermediate", text: "You train regularly and know the main lifts. Full programming." },
  { v: 3, name: "Advanced", text: "Strict pull-ups, dips and heavy single-leg work are your normal." },
];

export function Onboarding() {
  const settings = useStore((s) => s.settings);
  const [step, setStep] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const hero = EXERCISE_MAP["pullup"];
  const last = isCloudConfigured ? 3 : 2;
  const next = () => (step < last ? setStep(step + 1) : actions.completeOnboarding());
  const accountStep = isCloudConfigured && step === 3;
  return (
    <motion.div className="onb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="onb-card">
        <div className="onb-dots">
          {Array.from({ length: last + 1 }, (_, i) => (
            <i key={i} className={i <= step ? "on" : ""} />
          ))}
          <button className="onb-skip" onClick={() => actions.completeOnboarding()}>
            Skip
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            className="onb-step"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.25 }}
          >
            {step === 0 && (
              <>
                <div className="onb-hero">
                  <Figure anim={hero.anim} primary={hero.primary} secondary={hero.secondary} variant="card" label="Pull-up" />
                </div>
                <div className="onb-brand">
                  <Logo size={30} /> <span className="display">Forge</span>
                </div>
                <h1 className="display onb-title">Your home gym, coached.</h1>
                <p className="onb-text">
                  {EXERCISES.length} animated exercises built only for your bench, dumbbell, power tower and bands — and a coach that reads your recovery every
                  day.
                </p>
                <label className="onb-field">
                  <span>What should the coach call you?</span>
                  <input
                    autoFocus
                    value={settings.name}
                    placeholder="Your name"
                    onChange={(e) => actions.updateSettings({ name: e.target.value.slice(0, 24) })}
                    onKeyDown={(e) => e.key === "Enter" && next()}
                  />
                </label>
                <button className="onb-restore" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" size={15} /> New phone? Restore a backup
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  aria-label="Backup file"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    const text = await f.text();
                    if (!parseBackup(text)) {
                      toast("That file isn't a Forge backup");
                      return;
                    }
                    actions.importState(text);
                    actions.completeOnboarding();
                    toast("Backup restored — welcome back");
                  }}
                />
              </>
            )}
            {step === 1 && (
              <>
                <h1 className="display onb-title">How experienced are you?</h1>
                <p className="onb-text">This sets exercise difficulty, sets and starting dumbbell weights. Change it any time in Settings.</p>
                <div className="onb-levels">
                  {LEVELS.map((l) => (
                    <button key={l.v} className={`onb-level ${settings.level === l.v ? "is-on" : ""}`} onClick={() => actions.updateSettings({ level: l.v })}>
                      <span className="onb-bars">
                        {[1, 2, 3].map((b) => (
                          <i key={b} className={b <= l.v ? "on" : ""} />
                        ))}
                      </span>
                      <span>
                        <strong>{l.name}</strong>
                        <small>{l.text}</small>
                      </span>
                      {settings.level === l.v && <Icon name="check" size={18} stroke={3} />}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <h1 className="display onb-title">Your gym is ready.</h1>
                <p className="onb-text">Every workout, swap and suggestion only uses this gear. Travelling? Switch pieces off in Settings.</p>
                <ul className="onb-gear">
                  {ALL_EQUIPMENT.map((id, i) => (
                    <motion.li key={id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }}>
                      <span className="onb-gear-icon">
                        <EquipmentGlyph id={id} size={24} />
                      </span>
                      <span>
                        <strong>{EQUIPMENT_INFO[id].name}</strong>
                        <small>{EQUIPMENT_INFO[id].detail}</small>
                      </span>
                    </motion.li>
                  ))}
                </ul>
              </>
            )}
            {accountStep && (
              <>
                <h1 className="display onb-title">Save your progress.</h1>
                <p className="onb-text">
                  An account keeps every workout safe and brings it to any phone. Already have one? Log in and your history comes back.
                </p>
                <div className="onb-account">
                  <AccountForm
                    beforeSync={(mode) => {
                      if (mode === "register") actions.completeOnboarding();
                    }}
                    onDone={(done) => {
                      if (!getState().onboarded) actions.completeOnboarding();
                      toast(accountMessage(done));
                    }}
                  />
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="onb-actions">
          {step > 0 && (
            <button className="btn btn--ghost" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          {accountStep ? (
            <button className="btn btn--ghost onb-next" onClick={() => actions.completeOnboarding()}>
              Skip for now
            </button>
          ) : (
            <button className="btn btn--primary onb-next" onClick={next}>
              {step === last ? "Let's train" : "Continue"} <Icon name="chevron" size={18} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
