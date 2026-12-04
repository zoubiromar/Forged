import type { Prescription } from "../data/types";
import { toUnits } from "../engine/progression";

export function repsText(rx: Pick<Prescription, "reps" | "kind">): string {
  const [a, b] = rx.reps;
  const r = a === b ? `${a}` : `${a}–${b}`;
  return rx.kind === "time" ? `${r}s` : r;
}

export function rangeText(rx: Pick<Prescription, "reps">): string {
  const [a, b] = rx.reps;
  return a === b ? `${a}` : `${a}–${b}`;
}

/** "3 × 8–12" style label. */
export function formatRx(rx: Prescription): string {
  return `${rx.sets} × ${repsText(rx)}`;
}

export function rxDetail(rx: Prescription, units: "lb" | "kg" = "lb"): string {
  const parts = [`${rx.sets} ${rx.sets === 1 ? "set" : "sets"}`, rx.kind === "time" ? `${repsText(rx)} hold` : `${repsText(rx)} reps`];
  if (rx.perSide) parts.push("each side");
  if (rx.weight) parts.push(`${toUnits(rx.weight, units)} ${units}`);
  return parts.join(" · ");
}

export function restText(sec: number): string {
  if (sec < 60) return `${sec}s rest`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}:${String(s).padStart(2, "0")} rest` : `${m} min rest`;
}
