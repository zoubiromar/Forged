import { useId, useState } from "react";
import { logIn, MIN_PASSWORD, register } from "../auth/account";
import { actions, getState, useStore } from "../store/store";
import { syncNow, type SyncStatus } from "../sync/sync";
import { Icon } from "./Icon";
import { Segmented } from "./kit";
import "./account.css";

export type AccountMode = "register" | "login";

export interface AccountDone {
  mode: AccountMode;
  status: SyncStatus;
  /** Workouts that came down from the account. */
  added: number;
  /** Workouts this phone already had. */
  kept: number;
}

const plural = (n: number) => `${n} ${n === 1 ? "workout" : "workouts"}`;

/** The confirmation shown after creating an account or logging in, saying what came from where. */
export function accountMessage({ mode, status, added, kept }: AccountDone): string {
  const synced = status === "synced";
  if (mode === "register") {
    if (!synced) return "Account created. Your workouts back up as soon as you're online.";
    return kept > 0 ? `Account created. Your ${plural(kept)} are backed up.` : "Account created. You're backed up.";
  }
  if (!synced) return "Logged in. Your workouts sync as soon as you're online.";
  if (added > 0 && kept > 0) return `Logged in. Merged ${plural(added)} from your account with ${kept} on this phone.`;
  if (added > 0) return `Welcome back. ${plural(added)} restored.`;
  return "Logged in. Everything's in sync.";
}

/**
 * Email + password form for creating an account or logging in. On success it syncs right away, so creating an account
 * uploads this phone's progress and logging in merges the account's progress in.
 */
export function AccountForm({
  initialMode = "register",
  onDone,
  beforeSync,
  submitLabel,
}: {
  initialMode?: AccountMode;
  onDone: (done: AccountDone) => void;
  /** Runs once signed in, just before the first sync. */
  beforeSync?: (mode: AccountMode) => void;
  submitLabel?: Partial<Record<AccountMode, string>>;
}) {
  const id = useId();
  const workouts = useStore((s) => s.logs.length);
  const [mode, setMode] = useState<AccountMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const before = new Set(getState().logs.map((l) => l.id));
    const res = mode === "register" ? await register(email, password) : await logIn(email, password);
    if (!res.ok) {
      setBusy(false);
      setError(res.message);
      return;
    }
    if (mode === "login") actions.yieldSettingsToAccount();
    beforeSync?.(mode);
    const status = await syncNow();
    const added = getState().logs.filter((l) => !before.has(l.id)).length;
    setBusy(false);
    onDone({ mode, status, added, kept: before.size });
  };

  const label = mode === "register" ? (submitLabel?.register ?? "Create account") : (submitLabel?.login ?? "Log in");

  return (
    <form
      className="acct-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      noValidate
    >
      <Segmented<AccountMode>
        className="acct-tabs"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
        }}
        options={[
          { value: "register", label: "Create account" },
          { value: "login", label: "Log in" },
        ]}
      />
      <label className="acct-field" htmlFor={`${id}-email`}>
        <span>Email</span>
        <input
          id={`${id}-email`}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
        />
      </label>
      <label className="acct-field" htmlFor={`${id}-password`}>
        <span>Password</span>
        <span className="acct-pass">
          <input
            id={`${id}-password`}
            type={show ? "text" : "password"}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            placeholder={mode === "register" ? `At least ${MIN_PASSWORD} characters` : "Your password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
          />
          <button type="button" className="acct-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
            <Icon name={show ? "eyeOff" : "eye"} size={20} />
          </button>
        </span>
      </label>
      {error && (
        <p className="acct-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
        {busy ? (mode === "register" ? "Creating account…" : "Logging in…") : label}
      </button>
      <p className="acct-note">
        {mode === "register"
          ? workouts > 0
            ? `Your ${plural(workouts)} on this phone go with you. Nothing here is replaced.`
            : "Your workouts and settings follow you to any phone."
          : "Workouts on this phone and in your account are combined, never replaced."}{" "}
        Forgot your password? The app owner can reset it.
      </p>
    </form>
  );
}
