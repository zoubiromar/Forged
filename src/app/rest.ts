import { useSyncExternalStore } from "react";

export interface RestState {
  end: number;
  total: number;
  exerciseId: string;
  /** Route back to the exercise being rested between sets. */
  to?: string;
  /** "Superset" or "Next round" when the timer hands over to another exercise. */
  label?: string;
}

let rest: RestState | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** The rest countdown lives outside any page so it survives navigating back to the list. */
export const restTimer = {
  start(seconds: number, exerciseId: string, to?: string, label?: string) {
    rest = { end: Date.now() + seconds * 1000, total: seconds, exerciseId, to, label };
    emit();
  },
  add(seconds: number) {
    if (!rest) return;
    rest = { ...rest, end: rest.end + seconds * 1000, total: rest.total + seconds };
    emit();
  },
  stop() {
    rest = null;
    emit();
  },
  get: () => rest,
};

export function useRest(): RestState | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => rest,
    () => rest,
  );
}
