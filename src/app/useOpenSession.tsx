import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { actions, getState, isInProgress } from "../store/store";
import type { ActiveSession } from "../store/types";
import { Sheet } from "../ui/kit";

/** Opens a session, asking first if another one is already in progress. */
export function useOpenSession(): { open: (s: ActiveSession) => void; dialog: ReactNode } {
  const nav = useNavigate();
  const [pending, setPending] = useState<ActiveSession | null>(null);
  const go = (s: ActiveSession) => {
    actions.setActive(s);
    nav("/session");
  };
  const open = (s: ActiveSession) => {
    const current = getState().active;
    if (isInProgress(current) && current && current.templateId !== s.templateId) setPending(s);
    else if (isInProgress(current) && current && current.templateId === s.templateId) nav("/session");
    else go(s);
  };
  const current = getState().active;
  const dialog = (
    <Sheet open={!!pending} onClose={() => setPending(null)} title="Workout in progress">
      <p className="muted" style={{ marginBottom: 18 }}>
        You're partway through <strong style={{ color: "var(--text)" }}>{current?.title}</strong> ({current?.items.filter((i) => i.done).length}/{current?.items.length} done). Start{" "}
        <strong style={{ color: "var(--text)" }}>{pending?.title}</strong> instead?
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
