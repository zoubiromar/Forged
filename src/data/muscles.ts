export type MuscleId =
  | "chest"
  | "frontDelts"
  | "sideDelts"
  | "rearDelts"
  | "traps"
  | "lats"
  | "upperBack"
  | "lowerBack"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "obliques"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "adductors"
  | "abductors"
  | "calves";

export type GroupId = "chest" | "back" | "shoulders" | "biceps" | "triceps" | "core" | "quads" | "hamstrings" | "glutes" | "calves";

export interface MuscleInfo {
  id: MuscleId;
  name: string;
  group: GroupId;
  /** Hours until a hard session's fatigue has mostly cleared. */
  recoveryH: number;
  /** Weekly effective sets a home trainee should aim for (secondary work counts half). */
  weekly: number;
  /** Effective sets in one session that count as "fully worked". */
  saturation: number;
}

export const MUSCLES: Record<MuscleId, MuscleInfo> = {
  chest: { id: "chest", name: "Chest", group: "chest", recoveryH: 60, weekly: 12, saturation: 9 },
  frontDelts: { id: "frontDelts", name: "Front delts", group: "shoulders", recoveryH: 48, weekly: 6, saturation: 7 },
  sideDelts: { id: "sideDelts", name: "Side delts", group: "shoulders", recoveryH: 40, weekly: 10, saturation: 7 },
  rearDelts: { id: "rearDelts", name: "Rear delts", group: "shoulders", recoveryH: 40, weekly: 8, saturation: 6 },
  traps: { id: "traps", name: "Traps", group: "back", recoveryH: 48, weekly: 6, saturation: 6 },
  lats: { id: "lats", name: "Lats", group: "back", recoveryH: 60, weekly: 12, saturation: 9 },
  upperBack: { id: "upperBack", name: "Upper back", group: "back", recoveryH: 56, weekly: 10, saturation: 8 },
  lowerBack: { id: "lowerBack", name: "Lower back", group: "back", recoveryH: 72, weekly: 5, saturation: 5 },
  biceps: { id: "biceps", name: "Biceps", group: "biceps", recoveryH: 48, weekly: 10, saturation: 7 },
  triceps: { id: "triceps", name: "Triceps", group: "triceps", recoveryH: 48, weekly: 10, saturation: 7 },
  forearms: { id: "forearms", name: "Forearms", group: "biceps", recoveryH: 36, weekly: 4, saturation: 6 },
  abs: { id: "abs", name: "Abs", group: "core", recoveryH: 36, weekly: 10, saturation: 8 },
  obliques: { id: "obliques", name: "Obliques", group: "core", recoveryH: 36, weekly: 6, saturation: 6 },
  glutes: { id: "glutes", name: "Glutes", group: "glutes", recoveryH: 60, weekly: 10, saturation: 8 },
  quads: { id: "quads", name: "Quads", group: "quads", recoveryH: 72, weekly: 10, saturation: 8 },
  hamstrings: { id: "hamstrings", name: "Hamstrings", group: "hamstrings", recoveryH: 72, weekly: 8, saturation: 7 },
  adductors: { id: "adductors", name: "Adductors", group: "quads", recoveryH: 48, weekly: 4, saturation: 5 },
  abductors: { id: "abductors", name: "Hip abductors", group: "glutes", recoveryH: 40, weekly: 6, saturation: 6 },
  calves: { id: "calves", name: "Calves", group: "calves", recoveryH: 40, weekly: 8, saturation: 6 },
};

export const MUSCLE_IDS = Object.keys(MUSCLES) as MuscleId[];

export interface GroupInfo {
  id: GroupId;
  name: string;
  short: string;
  muscles: MuscleId[];
  /** Muscles that define "trained" for the group (minor helpers don't count). */
  major: MuscleId[];
  plural: boolean;
}

export const GROUPS: Record<GroupId, GroupInfo> = {
  chest: { id: "chest", name: "Chest", short: "Chest", muscles: ["chest"], major: ["chest"], plural: false },
  back: { id: "back", name: "Back", short: "Back", muscles: ["lats", "upperBack", "traps", "lowerBack"], major: ["lats", "upperBack"], plural: false },
  shoulders: {
    id: "shoulders",
    name: "Shoulders",
    short: "Delts",
    muscles: ["frontDelts", "sideDelts", "rearDelts"],
    major: ["sideDelts", "rearDelts", "frontDelts"],
    plural: true,
  },
  biceps: { id: "biceps", name: "Biceps", short: "Bis", muscles: ["biceps", "forearms"], major: ["biceps"], plural: true },
  triceps: { id: "triceps", name: "Triceps", short: "Tris", muscles: ["triceps"], major: ["triceps"], plural: true },
  core: { id: "core", name: "Core", short: "Core", muscles: ["abs", "obliques"], major: ["abs"], plural: false },
  quads: { id: "quads", name: "Quads", short: "Quads", muscles: ["quads", "adductors"], major: ["quads"], plural: true },
  hamstrings: { id: "hamstrings", name: "Hamstrings", short: "Hams", muscles: ["hamstrings"], major: ["hamstrings"], plural: true },
  glutes: { id: "glutes", name: "Glutes", short: "Glutes", muscles: ["glutes", "abductors"], major: ["glutes"], plural: true },
  calves: { id: "calves", name: "Calves", short: "Calves", muscles: ["calves"], major: ["calves"], plural: true },
};

export const GROUP_IDS = Object.keys(GROUPS) as GroupId[];

export const groupOf = (m: MuscleId): GroupId => MUSCLES[m].group;
