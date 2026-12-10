import type { MuscleId, GroupId } from "../data/muscles";
import type { EquipmentId, Level, Prescription, SessionLength, SlotSpec, WorkoutFormat } from "../data/types";
import type { ThemeId } from "../theme/themes";

export interface SetLog {
  reps: number;
  weight?: number;
  at: number;
}

export interface SessionItem {
  key: string;
  slot: SlotSpec;
  exerciseId: string;
  rx: Prescription;
  done: boolean;
  sets: SetLog[];
  /** Exercises already shown in this slot, so rerolls cycle through fresh options. */
  seen: string[];
}

export interface ActiveSession {
  id: string;
  templateId: string;
  source: "coach" | "library";
  title: string;
  tagline: string;
  focus: GroupId[];
  format: WorkoutFormat;
  rounds?: number;
  length: SessionLength;
  createdAt: number;
  startedAt?: number;
  items: SessionItem[];
  reasons?: string[];
  seed?: number;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  role: SlotSpec["role"];
  label: string;
  rx: Prescription;
  sets: SetLog[];
  completed: boolean;
}

export interface WorkoutLog {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  startedAt: number;
  finishedAt: number;
  title: string;
  tagline: string;
  templateId: string;
  source: "coach" | "library";
  focus: GroupId[];
  exercises: LoggedExercise[];
  /** Effective sets per muscle (primary 1, secondary 0.5, scaled by intensity). */
  load: Partial<Record<MuscleId, number>>;
  totalSets: number;
  totalReps: number;
  volume: number;
  prs: string[];
  feel?: 1 | 2 | 3 | 4 | 5;
  note?: string;
  /** Last change (finish, feel, note). When two phones hold different copies, the newer one wins. */
  updatedAt: number;
}

export interface Settings {
  theme: ThemeId;
  name: string;
  level: Level;
  units: "lb" | "kg";
  length: SessionLength;
  weeklyGoal: number;
  weekStart: 0 | 1;
  sound: boolean;
  haptics: boolean;
  autoRest: boolean;
  equipment: Record<EquipmentId, boolean>;
  showPaths: boolean;
}

export interface AppState {
  version: 2;
  settings: Settings;
  /** When settings were last chosen on a set-up device; 0 means untouched defaults. */
  settingsAt: number;
  logs: WorkoutLog[];
  /** Deleted workouts (id → when), so a deletion on one phone sticks on every phone. */
  deleted: Record<string, number>;
  active: ActiveSession | null;
  onboarded: boolean;
}

/** What syncs to the account. The in-progress workout stays on the phone. */
export type CloudState = Omit<AppState, "active">;
