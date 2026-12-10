import { describe, expect, it } from "vitest";
import { syncLabel } from "./sync";

describe("syncLabel", () => {
  const now = new Date(2026, 11, 10, 18).getTime();

  it("says how fresh the last sync is", () => {
    expect(syncLabel({ status: "synced", lastSyncedAt: now - 20_000 }, now)).toBe("Synced · just now");
    expect(syncLabel({ status: "synced", lastSyncedAt: now - 5 * 60_000 }, now)).toBe("Synced · 5 min ago");
    expect(syncLabel({ status: "synced", lastSyncedAt: now - 3 * 3600_000 }, now)).toBe("Synced · 3 h ago");
    expect(syncLabel({ status: "synced", lastSyncedAt: now - 3 * 86400_000 }, now)).toMatch(/^Synced · \S+/);
    expect(syncLabel({ status: "synced", lastSyncedAt: null }, now)).toBe("Synced");
  });

  it("explains every other state in plain words", () => {
    expect(syncLabel({ status: "syncing", lastSyncedAt: null }, now)).toBe("Syncing…");
    expect(syncLabel({ status: "offline", lastSyncedAt: null }, now)).toBe("Offline · will sync when online");
    expect(syncLabel({ status: "error", lastSyncedAt: null }, now)).toBe("Couldn't sync · will try again");
    expect(syncLabel({ status: "signed-out", lastSyncedAt: null }, now)).toBe("Not backed up");
  });
});
