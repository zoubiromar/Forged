import { motion } from "motion/react";
import { useRef, useState, type CSSProperties } from "react";
import { Figure } from "../anim/Figure";
import { EXERCISE_MAP } from "../data/exercises";
import type { EquipmentId, Level, SessionLength } from "../data/types";
import { logOut, useAccount } from "../auth/account";
import { actions, ALL_EQUIPMENT, getSyncSnapshot, parseBackup, useStore } from "../store/store";
import { syncLabel, syncNow, useSync } from "../sync/sync";
import { openAccount } from "../ui/AccountSheet";
import { revealTheme, THEMES } from "../theme/themes";
import { flushSync } from "react-dom";
import { EQUIPMENT_INFO, EquipmentGlyph } from "../ui/equipment";
import { Icon } from "../ui/Icon";
import { Segmented, Sheet, TopBar, toast } from "../ui/kit";
import "../ui/account.css";
import "./settings.css";

const PREVIEW = ["db-bench-press", "pullup", "goblet-squat", "db-lateral-raise", "vkr", "hip-thrust", "db-row", "jumping-jack", "db-curl", "dip-chest"];

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className={`toggle ${on ? "is-on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <motion.span layout className="toggle-knob" transition={{ type: "spring", stiffness: 500, damping: 32 }} />
    </button>
  );
}

export function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const logs = useStore((s) => s.logs);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ text: string; workouts: number } | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const account = useAccount();
  const sync = useSync();
  const signedIn = account.status === "signed-in";
  const snapshot = account.status === "off" ? null : getSyncSnapshot();
  const snapshotDate = snapshot ? new Date(snapshot.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";
  const workouts = (n: number) => `${n} ${n === 1 ? "workout" : "workouts"}`;

  const exportData = () => {
    const blob = new Blob([actions.exportState()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Backup downloaded");
  };

  const importData = async (file: File) => {
    const text = await file.text();
    const backup = parseBackup(text);
    if (!backup) {
      toast("That file isn't a Forge backup — nothing was changed");
      return;
    }
    setPendingImport({ text, workouts: backup.logs.length });
  };

  return (
    <div className="page settings">
      <TopBar title="Settings" back="/" />

      <section className="set-sec">
        <div className="section-title">
          <h2>
            <Icon name="palette" size={20} /> Theme
          </h2>
          <span className="faint">recolours the app and every animation</span>
        </div>
        <div className="themes">
          {THEMES.map((t, i) => {
            const ex = EXERCISE_MAP[PREVIEW[i % PREVIEW.length]];
            const on = settings.theme === t.id;
            return (
              <button
                key={t.id}
                className={`theme ${on ? "is-on" : ""}`}
                style={t.vars as CSSProperties}
                onClick={(e) => {
                  if (on) return;
                  const origin = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : null;
                  revealTheme(t.id, origin, () => flushSync(() => actions.updateSettings({ theme: t.id })));
                }}
                aria-pressed={on}
              >
                <div className="theme-stage">
                  <Figure anim={ex.anim} primary={ex.primary} secondary={ex.secondary} variant="thumb" offset={i * 0.6} label={`${t.name} preview`} />
                </div>
                <div className="theme-info">
                  <div className="theme-name">
                    {t.name}
                    {on && <Icon name="check" size={16} stroke={3} />}
                  </div>
                  <div className="theme-tag">{t.tagline}</div>
                  <div className="swatches">
                    {["--bg", "--surface-3", "--accent-lo", "--accent", "--accent-hi", "--text"].map((v) => (
                      <i key={v} style={{ background: t.vars[v] }} />
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="set-sec card set-card">
        <h2 className="set-h">
          <Icon name="user" size={20} /> You
        </h2>
        <label className="field">
          <span>Name</span>
          <input
            value={settings.name}
            placeholder="What should the coach call you?"
            onChange={(e) => actions.updateSettings({ name: e.target.value.slice(0, 24) })}
          />
        </label>
        <div className="field">
          <span>Experience</span>
          <Segmented<string>
            className="lvl"
            value={String(settings.level)}
            onChange={(v) => actions.updateSettings({ level: Number(v) as Level })}
            options={[
              { value: "1", label: "Beginner" },
              { value: "2", label: "Intermediate" },
              { value: "3", label: "Advanced" },
            ]}
          />
          <small>Controls exercise difficulty, sets and starting weights.</small>
        </div>
        <div className="field">
          <span>Default session length</span>
          <Segmented<SessionLength>
            className="slen"
            value={settings.length}
            onChange={(v) => actions.updateSettings({ length: v })}
            options={[
              { value: "quick", label: "Quick ~30" },
              { value: "standard", label: "Standard ~45" },
              { value: "long", label: "Long ~60" },
            ]}
          />
        </div>
        <div className="field-row">
          <div className="field">
            <span>Weekly goal</span>
            <div className="mini-stepper">
              <button onClick={() => actions.updateSettings({ weeklyGoal: Math.max(1, settings.weeklyGoal - 1) })} aria-label="Fewer workouts">
                <Icon name="minus" size={16} />
              </button>
              <strong className="display">{settings.weeklyGoal}</strong>
              <button onClick={() => actions.updateSettings({ weeklyGoal: Math.min(7, settings.weeklyGoal + 1) })} aria-label="More workouts">
                <Icon name="plus" size={16} />
              </button>
              <small>days / week</small>
            </div>
          </div>
          <div className="field">
            <span>Units</span>
            <Segmented<"lb" | "kg">
              className="units"
              value={settings.units}
              onChange={(v) => actions.updateSettings({ units: v })}
              options={[
                { value: "lb", label: "lb" },
                { value: "kg", label: "kg" },
              ]}
            />
          </div>
          <div className="field">
            <span>Week starts</span>
            <Segmented<string>
              className="wk"
              value={String(settings.weekStart)}
              onChange={(v) => actions.updateSettings({ weekStart: Number(v) as 0 | 1 })}
              options={[
                { value: "1", label: "Mon" },
                { value: "0", label: "Sun" },
              ]}
            />
          </div>
        </div>
      </section>

      <section className="set-sec card set-card">
        <h2 className="set-h">
          <Icon name="dumbbell" size={20} /> My gym
        </h2>
        <p className="muted set-p">Turn gear off when you travel — the coach and every reroll will only use what's on.</p>
        <div className="gear">
          {ALL_EQUIPMENT.map((id: EquipmentId) => (
            <div key={id} className={`gear-row ${settings.equipment[id] ? "" : "is-off"}`}>
              <span className="gear-icon">
                <EquipmentGlyph id={id} size={26} />
              </span>
              <span className="gear-text">
                <strong>{EQUIPMENT_INFO[id].name}</strong>
                <small>{EQUIPMENT_INFO[id].detail}</small>
              </span>
              <Toggle on={settings.equipment[id]} onChange={(v) => actions.setEquipment(id, v)} label={EQUIPMENT_INFO[id].short} />
            </div>
          ))}
          <div className="gear-row">
            <span className="gear-icon">
              <EquipmentGlyph id="bodyweight" size={26} />
            </span>
            <span className="gear-text">
              <strong>Bodyweight</strong>
              <small>Always available — push-ups, squats, planks and more.</small>
            </span>
          </div>
        </div>
      </section>

      <section className="set-sec card set-card">
        <h2 className="set-h">
          <Icon name="sound" size={20} /> Feedback
        </h2>
        <div className="switch-row">
          <span>
            <strong>Sounds</strong>
            <small>Rest countdown beeps, check-off chimes</small>
          </span>
          <Toggle on={settings.sound} onChange={(v) => actions.updateSettings({ sound: v })} label="Sounds" />
        </div>
        <div className="switch-row">
          <span>
            <strong>Vibration</strong>
            <small>Haptic taps on supported phones</small>
          </span>
          <Toggle on={settings.haptics} onChange={(v) => actions.updateSettings({ haptics: v })} label="Vibration" />
        </div>
        <div className="switch-row">
          <span>
            <strong>Auto rest timer</strong>
            <small>Starts after every logged set</small>
          </span>
          <Toggle on={settings.autoRest} onChange={(v) => actions.updateSettings({ autoRest: v })} label="Auto rest timer" />
        </div>
        <div className="switch-row">
          <span>
            <strong>Movement paths</strong>
            <small>Dotted trail showing how each exercise moves</small>
          </span>
          <Toggle on={settings.showPaths} onChange={(v) => actions.updateSettings({ showPaths: v })} label="Movement paths" />
        </div>
      </section>

      {account.status !== "off" && (
        <section className="set-sec card set-card" aria-label="Account">
          <h2 className="set-h">
            <Icon name="cloud" size={20} /> Account
          </h2>
          {account.status === "signed-in" ? (
            <>
              <div className="acct-status">
                <span className={`acct-status-icon ${sync.status === "synced" ? "is-ok" : ""}`}>
                  <Icon name={sync.status === "offline" || sync.status === "error" ? "cloudOff" : "cloudCheck"} size={22} />
                </span>
                <span>
                  <strong>{account.email}</strong>
                  <small className="acct-sync-label">{syncLabel(sync)}</small>
                </span>
              </div>
              <div className="data-actions">
                <button
                  className="btn btn--ghost"
                  disabled={sync.status === "syncing"}
                  onClick={async () => {
                    const status = await syncNow();
                    toast(
                      status === "synced"
                        ? "Synced"
                        : status === "offline"
                          ? "You're offline. It syncs when you're back online."
                          : "Couldn't sync. It tries again soon.",
                    );
                  }}
                >
                  <Icon name="reroll" size={18} /> Sync now
                </button>
                <button className="btn btn--ghost" onClick={() => setConfirmLogout(true)}>
                  <Icon name="logout" size={18} /> Log out
                </button>
              </div>
            </>
          ) : account.status === "signed-out" ? (
            <>
              <div className="acct-status">
                <span className="acct-status-icon">
                  <Icon name="cloudOff" size={22} />
                </span>
                <span>
                  <strong>Not backed up</strong>
                  <small>
                    {logs.length > 0
                      ? `Your ${workouts(logs.length)} live only on this phone. Save them to an email to use them on any phone.`
                      : "Create an account to keep your workouts safe on any phone."}
                  </small>
                </span>
              </div>
              <div className="data-actions">
                <button className="btn btn--primary" onClick={() => openAccount("register")}>
                  Create account
                </button>
                <button className="btn btn--ghost" onClick={() => openAccount("login")}>
                  Log in
                </button>
              </div>
            </>
          ) : (
            <p className="muted set-p">Checking your account…</p>
          )}
          {snapshot && (
            <button className="acct-undo" onClick={() => setConfirmUndo(true)}>
              Restore this phone's copy from before its first sync ({snapshotDate})
            </button>
          )}
        </section>
      )}

      <section className="set-sec card set-card">
        <h2 className="set-h">
          <Icon name="layers" size={20} /> Your data
        </h2>
        <p className="muted set-p">
          {signedIn
            ? `Kept on this device and backed up to your account (${workouts(logs.length)} logged). You can still export a backup file.`
            : `Everything lives on this device (${logs.length} workouts logged). Export a backup before clearing your browser or switching phones.`}
        </p>
        <div className="data-actions">
          <button className="btn btn--ghost" onClick={exportData}>
            <Icon name="download" size={18} /> Export backup
          </button>
          <button className="btn btn--ghost" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={18} /> Import backup
          </button>
          <button className="btn btn--ghost danger" onClick={() => setConfirmReset(true)}>
            <Icon name="trash" size={18} /> Reset everything
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importData(f);
            e.target.value = "";
          }}
        />
      </section>

      <p className="about">Forge · built around a Yoleo bench, an Eisenlink 50 lb dumbbell, a RELIFE power tower, Gritin mini loops and Polygon hip bands.</p>

      <Sheet open={!!pendingImport} onClose={() => setPendingImport(null)} title="Restore this backup?">
        <p className="muted" style={{ marginBottom: 16 }}>
          The backup has {pendingImport?.workouts ?? 0} logged {pendingImport?.workouts === 1 ? "workout" : "workouts"}. It replaces everything on this device (
          {logs.length} {logs.length === 1 ? "workout" : "workouts"} now).
          {signedIn && " Workouts saved in your account are merged back in on the next sync."}
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          <button
            className="btn btn--primary btn--block"
            onClick={() => {
              if (pendingImport) toast(actions.importState(pendingImport.text) ? "Backup restored" : "That file isn't a Forge backup");
              setPendingImport(null);
            }}
          >
            Restore backup
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setPendingImport(null)}>
            Cancel
          </button>
        </div>
      </Sheet>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset everything?">
        <p className="muted" style={{ marginBottom: 16 }}>
          This deletes all {logs.length} logged workouts on this device, your in-progress session and your settings (your theme stays).
          {signedIn && " You'll be logged out; your account keeps its copy, so logging in again brings everything back."}
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          <button
            className="btn btn--primary btn--block"
            onClick={async () => {
              setConfirmReset(false);
              if (signedIn) await logOut();
              actions.reset();
              toast("Fresh start");
            }}
          >
            Yes, reset
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setConfirmReset(false)}>
            Cancel
          </button>
        </div>
      </Sheet>

      <Sheet open={confirmLogout} onClose={() => setConfirmLogout(false)} title="Log out?">
        <p className="muted" style={{ marginBottom: 16 }}>
          Your {workouts(logs.length)} stay on this phone and in your account. Log in again any time to keep syncing.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          <button
            className="btn btn--primary btn--block"
            onClick={async () => {
              setConfirmLogout(false);
              await logOut();
              toast("Logged out. Your workouts are still here.");
            }}
          >
            Log out
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setConfirmLogout(false)}>
            Cancel
          </button>
        </div>
      </Sheet>

      <Sheet open={confirmUndo} onClose={() => setConfirmUndo(false)} title="Restore the earlier copy?">
        <p className="muted" style={{ marginBottom: 16 }}>
          This puts back the {workouts(snapshot?.state.logs.length ?? 0)} this phone had on {snapshotDate}, before its first sync.
          {signedIn && " You'll be logged out so they aren't merged again; your account keeps its own copy."} A workout in progress is kept.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          <button
            className="btn btn--primary btn--block"
            onClick={async () => {
              setConfirmUndo(false);
              if (signedIn) await logOut();
              toast(actions.restoreSyncSnapshot() ? "Earlier copy restored" : "Nothing to restore");
            }}
          >
            {signedIn ? "Restore and log out" : "Restore"}
          </button>
          <button className="btn btn--ghost btn--block" onClick={() => setConfirmUndo(false)}>
            Cancel
          </button>
        </div>
      </Sheet>
    </div>
  );
}
