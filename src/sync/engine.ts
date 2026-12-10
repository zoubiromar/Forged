import { sameData } from "../lib/canonical";
import { migrate, toCloud } from "../store/store";
import type { CloudState } from "../store/types";
import { mergeStates } from "./merge";

/** The account's saved copy. Each save names the version it read, and loses if someone saved in between. */
export interface Remote {
  pull(): Promise<{ state: unknown; version: number } | null>;
  insert(state: CloudState): Promise<"ok" | "exists">;
  update(state: CloudState, version: number): Promise<"ok" | "conflict">;
}

/** This phone's copy. read and apply run back to back with no await between, so nothing typed meanwhile is lost. */
export interface Local {
  read(): CloudState;
  apply(merged: CloudState): void;
}

export class SyncConflictError extends Error {
  constructor() {
    super("Another device kept saving at the same moment");
  }
}

/**
 * One full sync: pull the account's copy, merge it with the phone's, keep the result on the phone, then save it to
 * the account. A first sync uploads the phone's copy unchanged. If another device saved in between, pull and merge
 * again (up to `retries` more times). Returns the account's version after the sync.
 */
export async function syncOnce(remote: Remote, local: Local, retries = 3): Promise<number> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const row = await remote.pull();
    if (!row) {
      if ((await remote.insert(local.read())) === "ok") return 1;
      continue;
    }
    const merged = mergeStates(local.read(), row.state);
    local.apply(merged);
    if (sameData(merged, toCloud(migrate(row.state)))) return row.version;
    if ((await remote.update(merged, row.version)) === "ok") return row.version + 1;
  }
  throw new SyncConflictError();
}
