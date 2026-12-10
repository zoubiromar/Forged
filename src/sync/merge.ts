import { canonical } from "../lib/canonical";
import { migrate, toCloud } from "../store/store";
import type { CloudState, WorkoutLog } from "../store/types";

/** Pick the newer of two copies; equal times fall back to a fixed order so merging is order-independent. */
function newer<T>(a: T, aAt: number, b: T, bAt: number): T {
  if (aAt !== bAt) return aAt > bAt ? a : b;
  return canonical(a) >= canonical(b) ? a : b;
}

/**
 * Combine this phone's progress with the account's. Every workout that exists on either side survives unless one
 * side deleted it; when both hold the same workout the newer edit wins; the newer settings win; and a phone that
 * has been set up stays set up. The result is the same whichever side is "local", and merging again changes nothing.
 */
export function mergeStates(local: unknown, remote: unknown): CloudState {
  const a = toCloud(migrate(local));
  const b = toCloud(migrate(remote));

  const deleted: Record<string, number> = {};
  for (const [id, at] of [...Object.entries(a.deleted), ...Object.entries(b.deleted)]) deleted[id] = Math.max(deleted[id] ?? 0, at);

  const byId = new Map<string, WorkoutLog>();
  for (const log of [...a.logs, ...b.logs]) {
    if (log.id in deleted) continue;
    const seen = byId.get(log.id);
    byId.set(log.id, seen ? newer(seen, seen.updatedAt, log, log.updatedAt) : log);
  }
  const logs = [...byId.values()].sort((x, y) => x.finishedAt - y.finishedAt || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));

  const settings = newer({ v: a.settings, at: a.settingsAt }, a.settingsAt, { v: b.settings, at: b.settingsAt }, b.settingsAt);

  const sortedDeleted: Record<string, number> = {};
  for (const id of Object.keys(deleted).sort()) sortedDeleted[id] = deleted[id];

  return {
    version: 2,
    settings: settings.v,
    settingsAt: settings.at,
    logs,
    deleted: sortedDeleted,
    onboarded: a.onboarded || b.onboarded,
  };
}

/** What a merge brought in, for the "merged N workouts" message. */
export function mergeSummary(local: unknown, merged: CloudState): { added: number; removed: number } {
  const before = new Set(toCloud(migrate(local)).logs.map((l) => l.id));
  const after = new Set(merged.logs.map((l) => l.id));
  return { added: [...after].filter((id) => !before.has(id)).length, removed: [...before].filter((id) => !after.has(id)).length };
}
