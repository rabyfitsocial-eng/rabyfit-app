/**
 * Trainingssteuerung (Konzept „RABYFIT Vision“, Abschnitt Trainingssteuerung).
 * Alles regelbasiert und nachprüfbar. Zahlen sind VORLÄUFIG, bis Ramy sie freigibt.
 */
import { catalogById } from "./catalog";
import {
  EXERCISES,
  exerciseById,
  type Equipment,
  type Exercise,
} from "./exercises";
import { allowedForHealth } from "./health";
import { plannableEquipment } from "./planGenerator";
import type { LoggedSet, PlannedExercise, Profile, WorkoutLog } from "./types";

/** RIR = Wiederholungen „im Tank“. RPE = 10 − RIR (4+ zählt als 4). */
export const RIR_OPTIONS = [0, 1, 2, 3, 4] as const;
export const rpeFromRir = (rir: number) => 10 - Math.min(4, Math.max(0, rir));

const WEIGHTED: Equipment[] = [
  "dumbbells",
  "barbell",
  "machines",
  "kettlebell",
  "medball",
];
export const isWeighted = (ex?: Exercise) =>
  !!ex && !ex.timed && ex.needs.some((q) => WEIGHTED.includes(q));

/** Gewichtssprung: große Übungen mit Langhantel/Maschine 2,5 kg, sonst 1 kg (pro Hand bei Kurzhanteln). */
export function weightStep(ex: Exercise) {
  return ex.needs.includes("barbell") || ex.needs.includes("machines")
    ? 2.5
    : 1;
}

/** Wiederholungsbereich: geplanter Wert ist die Obergrenze, 2 darunter die Untergrenze. */
export const repRange = (planned: PlannedExercise) => ({
  low: Math.max(1, planned.reps - 2),
  high: planned.reps,
});

export type Suggestion = {
  reps: number;
  weight: number;
  /** Warum: für den kleinen Hinweis im Training */
  reason: "first" | "moreReps" | "moreWeight" | "hold" | "moreTime";
};

/**
 * Doppelte Progression.
 * - Gesteigert wird nur, wenn letztes Mal alle geplanten Sätze erledigt wurden, alle mit demselben Gewicht. Sonst: halten.
 * - Alle Sätze am oberen Ende des Bereichs und nicht am Limit (RIR ≥ 1 oder keine Angabe): Gewicht hoch, Wdh. auf Untergrenze.
 * - Sonst: 1 Wiederholung mehr, bis die Obergrenze erreicht ist.
 * - Letztes Mal am Limit (RIR 0) und Obergrenze nicht geschafft, oder schlechte Tagesform: halten.
 * Ohne Zusatzgewicht: Wiederholungen steigen bis Obergrenze + 5. Zeitübungen: +5 s bis + 30 s.
 */
export function suggestNext(
  planned: PlannedExercise,
  last: LoggedSet[] | null,
  opts: { lowReadiness?: boolean } = {},
): Suggestion {
  const ex = exerciseById(planned.exerciseId);
  const done = (last ?? []).filter((s) => s.done);
  if (!ex || done.length === 0)
    return {
      reps: planned.reps,
      weight: last?.[0]?.weight ?? 0,
      reason: "first",
    };

  const minReps = Math.min(...done.map((s) => s.reps));
  const weight = Math.max(...done.map((s) => s.weight));
  const atLimit = done.some((s) => s.rir === 0);

  if (opts.lowReadiness) return { reps: minReps, weight, reason: "hold" };

  // Nicht alle Sätze geschafft (oder einzelne leichter): erst einmal wiederholen
  const complete =
    done.length === last!.length && done.every((s) => s.weight === weight);
  if (!complete)
    return {
      reps: ex.timed ? minReps : Math.min(minReps, planned.reps),
      weight: ex.timed ? 0 : weight,
      reason: "hold",
    };

  if (ex.timed) {
    const cap = planned.reps + 30;
    if (atLimit || minReps >= cap)
      return { reps: Math.min(minReps, cap), weight: 0, reason: "hold" };
    return { reps: Math.min(cap, minReps + 5), weight: 0, reason: "moreTime" };
  }

  if (!isWeighted(ex) || weight === 0) {
    const cap = planned.reps + 5;
    if (atLimit || minReps >= cap)
      return { reps: Math.min(minReps, cap), weight, reason: "hold" };
    return { reps: Math.min(cap, minReps + 1), weight, reason: "moreReps" };
  }

  const { low, high } = repRange(planned);
  if (minReps >= high && !atLimit)
    return {
      reps: low,
      weight: round(weight + weightStep(ex)),
      reason: "moreWeight",
    };
  if (atLimit && minReps < high)
    return { reps: Math.max(low, minReps), weight, reason: "hold" };
  return {
    reps: Math.min(high, Math.max(low, minReps + 1)),
    weight,
    reason: "moreReps",
  };
}

const round = (n: number) => Math.round(n * 4) / 4;

/**
 * Alternative Übungen: gleiche Bewegungsart, mindestens ein gleicher Hauptmuskel,
 * mit dem vorhandenen Equipment machbar und mit dem Gesundheits-Check vereinbar.
 */
export function alternativesFor(
  exerciseId: string,
  profile: Profile,
  exclude: string[] = [],
): Exercise[] {
  const ex = exerciseById(exerciseId);
  if (!ex) return [];
  const eq = plannableEquipment(profile);
  const mainMuscles = catalogById(ex.id)?.primaryMuscles ?? [];
  return EXERCISES.filter(
    (o) =>
      o.id !== ex.id &&
      !exclude.includes(o.id) &&
      o.pattern === ex.pattern &&
      !o.sport &&
      (o.needs.length === 0 || o.needs.some((n) => eq.includes(n))) &&
      !(profile.lifestyle === "heavy" && o.heavyLoad) &&
      allowedForHealth(o, profile.health),
  )
    .map((o) => ({
      o,
      same: (catalogById(o.id)?.primaryMuscles ?? []).some((m) =>
        mainMuscles.includes(m),
      ),
    }))
    .sort((a, b) => Number(b.same) - Number(a.same))
    .map((x) => x.o)
    .slice(0, 4);
}

/** Harte Sätze je Muskel (Körperkarten-IDs) in einem Zeitraum: Hauptmuskel 1, Hilfsmuskel 0,5. */
export function setsPerMuscle(
  logs: WorkoutLog[],
  from: Date,
  to: Date,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const log of logs) {
    const d = new Date(log.date);
    if (d < from || d >= to) continue;
    for (const e of log.exercises) {
      const c = catalogById(e.exerciseId);
      if (!c) continue;
      const n = e.sets.filter((s) => s.done).length;
      if (!n) continue;
      c.primaryMuscles.forEach((m) => (out[m] = (out[m] ?? 0) + n));
      c.secondaryMuscles.forEach((m) => (out[m] = (out[m] ?? 0) + n * 0.5));
    }
  }
  return out;
}

/** Montag 0:00 der Woche von `now`. */
export function weekStart(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/**
 * Belastungshistorie: Sätze dieser Woche gegenüber dem Schnitt der 4 Wochen davor.
 * Hinweis „starker Sprung“ ab +30 % (vorläufig). Nur ein Trainingshinweis, keine Verletzungsaussage.
 */
export function loadTrend(logs: WorkoutLog[], now = new Date()) {
  const start = weekStart(now);
  const count = (from: Date, to: Date) =>
    logs
      .filter((l) => {
        const d = new Date(l.date);
        return d >= from && d < to;
      })
      .reduce(
        (sum, l) =>
          sum +
          l.exercises.reduce(
            (s, e) => s + e.sets.filter((x) => x.done).length,
            0,
          ),
        0,
      );
  const day = 86400000;
  const weeks = [1, 2, 3, 4].map((i) =>
    count(
      new Date(start.getTime() - i * 7 * day),
      new Date(start.getTime() - (i - 1) * 7 * day),
    ),
  );
  const active = weeks.filter((w) => w > 0);
  const avg = active.length
    ? active.reduce((a, b) => a + b, 0) / active.length
    : 0;
  const thisWeek = count(start, new Date(start.getTime() + 7 * day));
  const jump = avg > 0 && thisWeek > avg * 1.3;
  return { thisWeek, avg: Math.round(avg), weeks: weeks.reverse(), jump };
}
