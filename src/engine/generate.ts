import { EXERCISES, EXERCISE_MAP, usesOnly } from "../data/exercises";
import { TEMPLATE_MAP } from "../data/workouts";
import type { MuscleId } from "../data/muscles";
import type { EquipmentId, Exercise, Level, Prescription, Role, SessionLength, SlotSpec, WorkoutTemplate } from "../data/types";
import type { ActiveSession, SessionItem, WorkoutLog } from "../store/types";
import type { MuscleStates } from "./recovery";
import { hashString, mulberry32, uid } from "./rng";
import { suggestWeight } from "./progression";

export interface GenContext {
  level: Level;
  length: SessionLength;
  equipment: Set<EquipmentId>;
  states?: MuscleStates;
  /** Exercise ids from recent sessions, most recent session first. */
  recent?: string[][];
  logs?: WorkoutLog[];
  seed: number;
  /** 0 = fully deterministic (library), ~0.8 = daily variety (coach). */
  jitter: number;
}

const LENGTH_ORDER: Record<SessionLength, number> = { quick: 0, standard: 1, long: 2 };

export const slotActive = (slot: SlotSpec, length: SessionLength) => !slot.min || LENGTH_ORDER[length] >= LENGTH_ORDER[slot.min];

const overlap = (a: readonly MuscleId[] | undefined, b: readonly MuscleId[]) => (a ? a.filter((m) => b.includes(m)).length : 0);

interface Filter {
  role: boolean;
  targets: boolean;
  level: boolean;
}

function eligible(ex: Exercise, slot: SlotSpec, ctx: GenContext, f: Filter): boolean {
  if (!usesOnly(ex, ctx.equipment)) return false;
  if (slot.avoid?.includes(ex.id)) return false;
  const preferred = slot.prefer?.includes(ex.id) ?? false;
  if (!slot.patterns.includes(ex.pattern) && !preferred) return false;
  if (f.role && !ex.roles.includes(slot.role) && !preferred) return false;
  if (f.level && ex.level > ctx.level) return false;
  if (f.targets && slot.targets && slot.targets.length > 0) {
    const pool = slot.role === "warmup" || slot.role === "cooldown" ? [...ex.primary, ...ex.secondary] : ex.primary;
    if (overlap(slot.targets, pool) === 0 && !preferred) return false;
  }
  return true;
}

function score(ex: Exercise, slot: SlotSpec, ctx: GenContext, rand: () => number): number {
  let s = 0;
  const pi = slot.prefer?.indexOf(ex.id) ?? -1;
  if (pi >= 0) s += 3 - pi * 0.4;
  s += 0.45 * overlap(slot.targets, ex.primary);
  if (ctx.states) {
    const rs = ex.primary.map((m) => ctx.states![m].readiness);
    const avg = rs.reduce((a, b) => a + b, 0) / Math.max(1, rs.length);
    s += 1.6 * (avg - 0.75);
  }
  if (ctx.recent?.length) {
    if (ctx.recent[0]?.includes(ex.id)) s -= 1.1;
    else if (ctx.recent.slice(1, 3).some((r) => r.includes(ex.id))) s -= 0.45;
  }
  if (ex.level < ctx.level - 1 && slot.role !== "warmup" && slot.role !== "cooldown") s -= 0.5;
  if (ex.level === ctx.level && (slot.role === "main" || slot.role === "secondary")) s += 0.2;
  s += ctx.jitter * rand();
  return s;
}

/** Ranked candidates for a slot, strictest filter first, relaxing only when nothing fits. */
export function candidates(slot: SlotSpec, ctx: GenContext, exclude: Set<string>, salt = 0): Exercise[] {
  const rand = mulberry32(ctx.seed ^ hashString(slot.label + slot.role) ^ salt);
  const stages: Filter[] = [
    { role: true, targets: true, level: true },
    { role: false, targets: true, level: true },
    { role: false, targets: false, level: true },
    { role: false, targets: false, level: false },
  ];
  for (const f of stages) {
    const list = EXERCISES.filter((e) => !exclude.has(e.id) && eligible(e, slot, ctx, f));
    if (list.length > 0) {
      const scored = list.map((e) => ({ e, s: score(e, slot, ctx, rand) }));
      scored.sort((a, b) => b.s - a.s);
      return scored.map((x) => x.e);
    }
  }
  return [];
}

const ROLE_SETS: Record<Role, [number, number, number]> = {
  warmup: [1, 1, 2],
  main: [3, 4, 4],
  secondary: [3, 3, 4],
  accessory: [2, 3, 3],
  isolation: [2, 3, 3],
  finisher: [2, 2, 3],
  core: [2, 3, 3],
  conditioning: [3, 3, 4],
  cooldown: [1, 1, 1],
};

const ROLE_REST: Record<Role, number> = {
  warmup: 20,
  main: 120,
  secondary: 90,
  accessory: 60,
  isolation: 60,
  finisher: 45,
  core: 45,
  conditioning: 30,
  cooldown: 10,
};

export function prescribe(ex: Exercise, slot: SlotSpec, ctx: GenContext, template?: Pick<WorkoutTemplate, "format" | "rounds">): Prescription {
  const circuit = template?.format === "circuit";
  let sets = slot.sets ?? ROLE_SETS[slot.role][ctx.level - 1];
  if (ctx.length === "quick" && slot.role !== "main" && !slot.sets) sets = Math.max(1, sets - 1);
  if (circuit && slot.role !== "warmup" && slot.role !== "cooldown") sets = template?.rounds ?? 3;
  let reps: [number, number];
  if (slot.reps && (ex.kind === "reps" || slot.reps[0] >= 15)) {
    reps = slot.reps;
  } else if (ex.kind === "time") {
    reps = slot.role === "warmup" ? [ex.reps[0], ex.reps[0]] : ex.reps;
  } else if (slot.role === "warmup") {
    reps = [ex.reps[0], ex.reps[0]];
  } else if (slot.role === "main" && ex.mechanics === "compound") {
    const mid = Math.round((ex.reps[0] + ex.reps[1]) / 2);
    reps = [ex.reps[0], Math.max(ex.reps[0], mid)];
  } else {
    reps = ex.reps;
  }
  const kind = slot.reps && ex.kind === "reps" && slot.reps[0] >= 30 ? "time" : ex.kind;
  const rest = slot.rest ?? (circuit ? (slot.role === "warmup" || slot.role === "cooldown" ? 15 : 20) : ROLE_REST[slot.role]);
  const rx: Prescription = { sets, reps, kind, perSide: ex.perSide, rest };
  if (ex.load && ex.equipment.includes("dumbbell")) {
    const w = suggestWeight(ex, rx, ctx.level, ctx.logs ?? []);
    rx.weight = w.weight;
    if (w.note) rx.note = w.note;
  }
  return rx;
}

function makeItem(slot: SlotSpec, ex: Exercise, ctx: GenContext, template: Pick<WorkoutTemplate, "format" | "rounds">, index: number): SessionItem {
  return {
    key: `${index}-${slot.role}-${hashString(slot.label).toString(36)}`,
    slot,
    exerciseId: ex.id,
    rx: prescribe(ex, slot, ctx, template),
    done: false,
    sets: [],
    seen: [ex.id],
  };
}

/** Narrow the athlete's gear to what a workout promises ("bands only", "no equipment"). */
export function templateGear(template: Pick<WorkoutTemplate, "gear"> | undefined, ctx: GenContext): GenContext {
  if (!template?.gear) return ctx;
  const allowed = new Set(template.gear);
  return { ...ctx, equipment: new Set([...ctx.equipment].filter((q) => allowed.has(q))) };
}

export function buildItems(template: WorkoutTemplate, base: GenContext): SessionItem[] {
  const ctx = templateGear(template, base);
  const used = new Set<string>();
  const items: SessionItem[] = [];
  template.slots.forEach((slot, i) => {
    if (!slotActive(slot, ctx.length)) return;
    const pick = candidates(slot, ctx, used, i * 7919)[0];
    if (!pick) return;
    used.add(pick.id);
    items.push(makeItem(slot, pick, ctx, template, i));
  });
  return linkSupersets(items);
}

const FULL_GEAR = new Set<EquipmentId>(["bench", "dumbbell", "tower", "miniband", "hipband"]);
const fitCache = new Map<string, TemplateFit>();

export interface TemplateFit {
  /** Share of the workout's slots that can be filled with the athlete's gear (0–1). */
  ratio: number;
  /** Gear the full version of this workout uses that the athlete has switched off. */
  missing: EquipmentId[];
}

/** How well a workout survives with the athlete's current gear. */
export function templateFit(template: WorkoutTemplate, equipment: Set<EquipmentId>, length: SessionLength = "standard"): TemplateFit {
  const key = `${template.id}|${length}|${[...equipment].sort().join(",")}`;
  const hit = fitCache.get(key);
  if (hit) return hit;
  const base = { level: 2 as Level, length, seed: hashString(template.id), jitter: 0 };
  // Judge the working slots: a workout that keeps its warm-up and stretches but loses its main lifts isn't the same workout.
  const isWork = (sl: SlotSpec) => sl.role !== "warmup" && sl.role !== "cooldown" && sl.role !== "core";
  const work = template.slots.filter((sl) => slotActive(sl, length) && isWork(sl));
  const filled = new Set(buildItems(template, { ...base, equipment }).map((it) => it.slot));
  const used = new Set<EquipmentId>();
  for (const it of buildItems(template, { ...base, equipment: FULL_GEAR })) for (const q of EXERCISE_MAP[it.exerciseId].equipment) used.add(q);
  const workSlots = work.length ? work : template.slots.filter((sl) => slotActive(sl, length));
  let ratio = workSlots.filter((sl) => filled.has(sl)).length / (workSlots.length || 1);
  if (workSlots.some((sl) => sl.role === "main" && !filled.has(sl))) ratio = Math.min(ratio, 0.5);
  const fit = { ratio, missing: [...used].filter((q) => !equipment.has(q)) };
  fitCache.set(key, fit);
  return fit;
}

/** Seconds between the two halves of a superset — just long enough to switch exercises. */
export const SUPERSET_GAP = 15;

/** The first exercise of a superset pair hands straight over to its partner instead of resting. */
export function linkSupersets(items: SessionItem[]): SessionItem[] {
  return items.map((it, i) => {
    const paired = !!it.slot.group && items[i + 1]?.slot.group === it.slot.group;
    return paired && it.rx.rest !== SUPERSET_GAP ? { ...it, rx: { ...it.rx, rest: SUPERSET_GAP } } : it;
  });
}

/** Where a set of this item leads: its superset partner, back to the start of the pair, or nowhere. */
export function supersetFlow(items: SessionItem[], index: number): { next?: SessionItem; back?: SessionItem } {
  const group = items[index]?.slot.group;
  if (!group) return {};
  const members = items.filter((it) => it.slot.group === group);
  if (members.length < 2) return {};
  const pos = members.findIndex((it) => it.key === items[index].key);
  return pos < members.length - 1 ? { next: members[pos + 1] } : { back: members[0] };
}

export function buildSession(template: WorkoutTemplate, ctx: GenContext, source: "coach" | "library", reasons?: string[]): ActiveSession {
  return {
    id: uid(),
    templateId: template.id,
    source,
    title: template.name,
    tagline: template.tagline,
    focus: template.focus,
    format: template.format,
    rounds: template.rounds,
    length: ctx.length,
    createdAt: Date.now(),
    items: buildItems(template, ctx),
    reasons,
  };
}

/**
 * Swap one exercise for the next best fit for the same slot. The slot keeps its
 * role and movement pattern, so the session's intentional order never changes.
 */
export function rerollOptions(session: ActiveSession, index: number, base: GenContext): Exercise[] {
  const ctx = templateGear(TEMPLATE_MAP[session.templateId], base);
  const item = session.items[index];
  const others = new Set(session.items.filter((_, i) => i !== index).map((it) => it.exerciseId));
  others.add(item.exerciseId);
  return candidates(item.slot, ctx, others, index * 7919);
}

export function reroll(session: ActiveSession, index: number, ctx: GenContext, template?: Pick<WorkoutTemplate, "format" | "rounds">): ActiveSession {
  const item = session.items[index];
  const options = rerollOptions(session, index, ctx);
  if (options.length === 0) return session;
  const fresh = options.find((e) => !item.seen.includes(e.id));
  const next = fresh ?? options[0];
  const seen = fresh ? [...item.seen, next.id] : [item.exerciseId, next.id];
  return replaceItem(session, index, next, seen, ctx, template);
}

/** Put a specific exercise into a slot (the athlete picked it from the replacement list). */
export function swapTo(
  session: ActiveSession,
  index: number,
  exerciseId: string,
  ctx: GenContext,
  template?: Pick<WorkoutTemplate, "format" | "rounds">,
): ActiveSession {
  const item = session.items[index];
  const next = EXERCISE_MAP[exerciseId];
  if (!item || !next || item.exerciseId === exerciseId) return session;
  const seen = item.seen.includes(exerciseId) ? item.seen : [...item.seen, exerciseId];
  return replaceItem(session, index, next, seen, ctx, template);
}

function replaceItem(
  session: ActiveSession,
  index: number,
  next: Exercise,
  seen: string[],
  ctx: GenContext,
  template?: Pick<WorkoutTemplate, "format" | "rounds">,
): ActiveSession {
  const item = session.items[index];
  const tpl = template ?? { format: session.format, rounds: session.rounds };
  const updated: SessionItem = {
    ...item,
    exerciseId: next.id,
    rx: prescribe(next, item.slot, ctx, tpl),
    done: false,
    sets: [],
    seen,
  };
  return { ...session, items: linkSupersets(session.items.map((it, i) => (i === index ? updated : it))) };
}

/** Rough duration including rests and transitions. */
export function estimateSeconds(items: SessionItem[]): number {
  let t = 0;
  items.forEach((it, i) => {
    const ex = EXERCISE_MAP[it.exerciseId];
    if (!ex) return;
    const reps = (it.rx.reps[0] + it.rx.reps[1]) / 2;
    const work = it.rx.kind === "time" ? reps : reps * ex.tempo;
    const sides = it.rx.perSide ? 2 : 1;
    const paired = !!it.slot.group && items[i + 1]?.slot.group === it.slot.group;
    t += it.rx.sets * (work * sides + it.rx.rest) + (paired ? 10 : 35);
  });
  return t;
}

export function totalSets(items: SessionItem[]): number {
  return items.reduce((a, it) => a + it.rx.sets, 0);
}
