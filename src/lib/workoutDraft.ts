/**
 * Laufendes Training: wird nach jeder Eingabe auf dem Handy gesichert.
 * App-Absturz, leerer Akku oder die X-Taste löschen keinen Satz mehr.
 */
import type { KV } from "./persistence";
import type {
  LoggedSet,
  PlanDay,
  PlannedExercise,
  SessionMinutes,
  WorkoutLog,
} from "./types";

export type WorkoutDraft = {
  /** Wird zur id des gespeicherten Trainings. So kann nichts doppelt gespeichert werden. */
  id: string;
  /** Kopie der Einheit: das Training bleibt offen, auch wenn der Plan neu erstellt wird */
  day: PlanDay;
  light: boolean;
  deload: boolean;
  minutes: SessionMinutes | null;
  swaps: Record<string, string>;
  /** Reihenfolge der Schlüssel = Reihenfolge im Training */
  sets: Record<string, LoggedSet[]>;
  /** Trainingszeit ohne lange Unterbrechungen */
  activeMs: number;
  /** Letzte Eingabe (ISO) */
  savedAt: string;
  /** Ende der laufenden Pause (ms seit 1970) */
  restEndsAt?: number | null;
};

/** Längere Lücken zwischen zwei Eingaben zählen nicht als Trainingszeit */
export const MAX_GAP_MS = 10 * 60 * 1000;

export const addActive = (activeMs: number, lastAt: number, now: number) =>
  activeMs + Math.min(MAX_GAP_MS, Math.max(0, now - lastAt));

export const doneSets = (d: Pick<WorkoutDraft, "sets">) =>
  Object.values(d.sets)
    .flat()
    .filter((s) => s.done).length;

export const totalSets = (d: Pick<WorkoutDraft, "sets">) =>
  Object.values(d.sets).flat().length;

/**
 * Sätze an eine geänderte Einheit anpassen (Zeitwahl, Tausch). Eingetragene Werte und erledigte Sätze bleiben.
 * `trimmed` merkt sich weggefallene Sätze, damit sie bei „voll“ mit ihren Werten zurückkommen.
 */
export function reflowSets(
  prev: Record<string, LoggedSet[]>,
  exercises: PlannedExercise[],
  countOf: (e: PlannedExercise) => number,
  build: (e: PlannedExercise) => LoggedSet[],
  trimmed: Record<string, LoggedSet[]>,
): Record<string, LoggedSet[]> {
  const out: Record<string, LoggedSet[]> = {};
  for (const e of exercises) {
    const had = prev[e.exerciseId];
    if (!had?.length) {
      out[e.exerciseId] = build(e);
      continue;
    }
    const count = Math.max(countOf(e), had.filter((x) => x.done).length);
    if (count <= had.length) {
      if (count < had.length) trimmed[e.exerciseId] = had.slice(count);
      out[e.exerciseId] = had.slice(0, count);
      continue;
    }
    const last = had[had.length - 1];
    const back = trimmed[e.exerciseId] ?? [];
    const extra = Array.from(
      { length: count - had.length },
      (_, j) =>
        back[j] ?? { reps: last.reps, weight: last.weight, done: false },
    );
    trimmed[e.exerciseId] = back.slice(extra.length);
    out[e.exerciseId] = [...had, ...extra];
  }
  // Übungen mit erledigten Sätzen fallen nie weg
  for (const [id, sets] of Object.entries(prev))
    if (!out[id] && sets.some((x) => x.done)) out[id] = sets;
  return out;
}

export function draftToLog(
  d: WorkoutDraft,
  date: string = d.savedAt,
): WorkoutLog {
  return {
    id: d.id,
    dayId: d.day.id,
    date,
    durationMin: Math.max(1, Math.round(d.activeMs / 60000)),
    exercises: Object.entries(d.sets).map(([exerciseId, sets]) => ({
      exerciseId,
      sets,
    })),
  };
}

export function parseDraft(raw: string | null): WorkoutDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as WorkoutDraft | null;
    if (!d?.id || !d.sets || !Array.isArray(d.day?.exercises)) return null;
    if (!Object.values(d.sets).every(Array.isArray)) return null;
    return d;
  } catch {
    return null;
  }
}

export function createDraftStore(kv: KV, key: string) {
  let current: WorkoutDraft | null = null;
  const listeners = new Set<() => void>();
  // Nacheinander schreiben, der neueste Stand zählt
  let dirty = false;
  let running: Promise<void> | null = null;
  const write = () => {
    dirty = true;
    running ??= (async () => {
      try {
        while (dirty) {
          dirty = false;
          if (current) await kv.setItem(key, JSON.stringify(current));
          else await kv.removeItem(key);
        }
      } finally {
        running = null;
      }
    })();
    return running;
  };
  return {
    get: () => current,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    load: async () => {
      const raw = await kv.getItem(key);
      current = parseDraft(raw);
      // Unlesbares nicht wegwerfen, sondern beiseitelegen
      if (raw && !current) await kv.setItem(`${key}.broken`, raw);
      listeners.forEach((l) => l());
    },
    /** Das Versprechen ist erfüllt, wenn der Stand wirklich gespeichert ist */
    set: (d: WorkoutDraft | null): Promise<void> => {
      if (d === null && current === null && !running) return Promise.resolve();
      current = d;
      listeners.forEach((l) => l());
      return write();
    },
  };
}
