import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { TEMPLATE_MAP } from "../data/workouts";
import { templateFit } from "../engine/generate";
import { actions, equipmentSet, getState, isInProgress } from "../store/store";
import type { ActiveSession } from "../store/types";
import { EQUIPMENT_INFO } from "../ui/equipment";
import { Sheet, toast } from "../ui/kit";

/** Opens a session, asking first if another one is already in progress. */
export function useOpenSession(): { open: (s: ActiveSession) => void; dialog: ReactNode } {
  const nav = useNavigate();
  const [pending, setPending] = useState<ActiveSession | null>(null);
  const go = (s: ActiveSession) => {
    actions.setActive(s);
    nav("/session");
  };
  const open = (s: ActiveSession) => {
    if (s.items.length < 2) {
      const tpl = TEMPLATE_MAP[s.templateId];
      const missing = tpl ? templateFit(tpl, equipmentSet(getState().settings)).missing : [];
      const names = missing.map((q) => EQUIPMENT_INFO[q].short.toLowerCase()).join(" or ");
      toast(`${s.title} needs your ${names || "gear"} — switch it on in Settings → My gym.`);
      return;
    }
    const current = getState().active;
    const sameDay = !!current && new Date(current.createdAt).toDateString() === new Date().toDateString();
    const same =
      !!current && current.templateId === s.templateId && current.source === s.source && current.length === s.length && (sameDay || isInProgress(current));
    if (same) nav("/session");
    else if (isInProgress(current)) setPending(s);
    else go(s);
  };
  const current = getState().active;
  const dialog = (
    <Sheet open={!!pending} onClose={() => setPending(null)} title="Workout in progress">
      <p className="muted" style={{ marginBottom: 18 }}>
        You're partway through <strong style={{ color: "var(--text)" }}>{current?.title}</strong> ({current?.items.filter((i) => i.done).length}/
        {current?.items.length} done). Start <strong style={{ color: "var(--text)" }}>{pending?.title}</strong> instead?
      </p>
      <div style={{ display: "grid", gap: 10 }}>
        <button
          className="btn btn--primary btn--block"
          onClick={() => {
            if (pending) go(pending);
            setPending(null);
          }}
        >
          Start {pending?.title}
        </button>
        <button
          className="btn btn--ghost btn--block"
          onClick={() => {
            setPending(null);
            nav("/session");
          }}
        >
          Resume {current?.title}
        </button>
      </div>
    </Sheet>
  );
  return { open, dialog };
}
