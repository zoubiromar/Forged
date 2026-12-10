import { useSyncExternalStore } from "react";
import { AccountForm, accountMessage, type AccountMode } from "./AccountForm";
import { Sheet, toast } from "./kit";

let current: { open: boolean; mode: AccountMode } = { open: false, mode: "register" };
const listeners = new Set<() => void>();

function set(next: typeof current) {
  current = next;
  for (const l of listeners) l();
}

/** Open the account sheet from anywhere (Home chip, Settings). */
export const openAccount = (mode: AccountMode = "register") => set({ open: true, mode });
const closeAccount = () => set({ ...current, open: false });

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function AccountSheet() {
  const { open, mode } = useSyncExternalStore(subscribe, () => current);
  return (
    <Sheet open={open} onClose={closeAccount} title="Back up your progress">
      <AccountForm
        key={mode}
        initialMode={mode}
        onDone={(done) => {
          closeAccount();
          toast(accountMessage(done));
        }}
      />
    </Sheet>
  );
}
