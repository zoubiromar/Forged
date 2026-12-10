import { useEffect, useState } from "react";
import { useAccount } from "../auth/account";
import { getState, isInProgress } from "../store/store";
import { AccountForm, accountMessage, type AccountMode } from "./AccountForm";
import { Icon } from "./Icon";
import { Sheet, toast } from "./kit";

const DISMISS_KEY = "forge:prompt:dismissedAt";
/** "Not now" holds the question off for this long. */
export const ASK_AGAIN_MS = 3 * 24 * 3600 * 1000;

function dismissedRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return at > 0 && Date.now() - at < ASK_AGAIN_MS;
  } catch {
    return false;
  }
}

/**
 * Asked once when the app opens on a phone that has progress but no account: save it to an email so it follows you to a
 * new phone. Creating an account uploads the progress unchanged; logging in merges it with the account's.
 */
export function SaveProgressPrompt() {
  const account = useAccount();
  const [phase, setPhase] = useState<"waiting" | "ask" | "form" | "done">("waiting");
  const [mode, setMode] = useState<AccountMode>("register");
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (phase !== "waiting" || account.status === "loading") return;
    const s = getState();
    const ask = account.status === "signed-out" && s.onboarded && s.logs.length > 0 && !isInProgress(s.active) && !dismissedRecently();
    setCount(s.logs.length);
    setPhase(ask ? "ask" : "done");
  }, [account.status, phase]);

  const notNow = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* asked again next time instead */
    }
    setPhase("done");
  };

  const choose = (m: AccountMode) => {
    setMode(m);
    setPhase("form");
  };

  const workouts = `${count} ${count === 1 ? "workout" : "workouts"}`;

  return (
    <Sheet open={phase === "ask" || phase === "form"} onClose={notNow} title={phase === "form" && mode === "login" ? "Log in" : `Save your ${workouts}?`}>
      {phase === "ask" ? (
        <div className="save-prompt">
          <div className="save-prompt-icon">
            <Icon name="cloud" size={30} />
          </div>
          <p className="muted">
            You have {workouts} on this phone. Save them to your email so they follow you to a new phone. Nothing on this phone changes.
          </p>
          <div className="save-prompt-actions">
            <button className="btn btn--primary btn--block" onClick={() => choose("register")}>
              Create account
            </button>
            <button className="btn btn--ghost btn--block" onClick={() => choose("login")}>
              I already have an account
            </button>
            <button className="save-prompt-later" onClick={notNow}>
              Not now
            </button>
          </div>
        </div>
      ) : (
        <AccountForm
          initialMode={mode}
          onDone={(done) => {
            setPhase("done");
            toast(accountMessage(done));
          }}
        />
      )}
    </Sheet>
  );
}
