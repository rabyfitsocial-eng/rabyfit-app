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

/**
 * RIR = Wiederholungen „im Tank“ (Reps in Reserve). RPE-Skala nach RIR: RPE = 10 − RIR.
 * RIR 0 = RPE 10 (nichts mehr möglich), RIR 1 = RPE 9, RIR 2 = RPE 8, RIR 3 = RPE 7, RIR 4+ = RPE ≤ 6.
 */
export const RIR_OPTIONS = [0, 1, 2, 3, 4] as const;
export const rpeFromRir = (rir: number) => 10 - Math.min(4, Math.max(0, rir));
export const rirLabel = (rir: number) => (rir >= 4 ? "4+" : String(rir));
export const rpeLabel = (rir: number) =>
  rir >= 4 ? "≤ 6" : String(rpeFromRir(rir));

const WEIGHTED: Equipment[] = [
  "dumbbells",
  "barbell",
  "machines",
  "kettlebell",
  "medball",
];
export const isWeighted = (ex?: Exercise) =>
  !!ex && !ex.timed && ex.needs.some((q) => WEIGHTED.includes(q));

/** Verfügbare Gewichtsstufen je Gerät (kleinster möglicher Sprung, kg). Vom Nutzer änderbar. */
export type WeightSteps = Partial<Record<Equipment, number>>;
export const DEFAULT_WEIGHT_STEPS: Record<
  "barbell" | "machines" | "dumbbells" | "kettlebell" | "medball",
  number
> = {
  barbell: 2.5,
  machines: 2.5,
  dumbbells: 2,
  kettlebell: 4,
  medball: 1,
};

/** Kleinste verfügbare Stufe für die Übung */
export function weightStep(ex: Exercise, steps: WeightSteps = {}) {
  const eq = (
    ["barbell", "machines", "dumbbells", "kettlebell", "medball"] as const
  ).find((q) => ex.needs.includes(q));
  return eq ? (steps[eq] ?? DEFAULT_WEIGHT_STEPS[eq]) : 1;
}

/** Relative Steigerung (Pilotwert 2,5 %), aufgerundet auf die verfügbare Stufe, mindestens eine Stufe. */
export const RELATIVE_INCREASE = 0.025;
export function weightIncrease(
  ex: Exercise,
  weight: number,
  steps: WeightSteps = {},
) {
  const step = weightStep(ex, steps);
  return Math.max(
    step,
    Math.ceil((weight * RELATIVE_INCREASE) / step - 1e-9) * step,
  );
}

/** So viele Einheiten hintereinander muss das obere Ende erreicht sein, bevor das Gewicht steigt (Pilotwert) */
export const CONFIRM_SESSIONS = 2;

/** Wiederholungsbereich: geplanter Wert ist die Obergrenze, 2 darunter die Untergrenze. */
export const repRange = (planned: PlannedExercise) => ({
  low: Math.max(1, planned.reps - 2),
  high: planned.reps,
});

export type Suggestion = {
  reps: number;
  weight: number;
  /** Warum: für den kleinen Hinweis im Training */
  reason:
    | "first"
    | "moreReps"
    | "moreWeight"
    | "hold"
    | "moreTime"
    | "confirm"
    | "rirNeeded";
};

const doneSets = (s: LoggedSet[] | null | undefined) =>
  (s ?? []).filter((x) => x.done);

/**
 * Doppelte Progression über mehrere Einheiten.
 * - Gewicht steigt erst, wenn in den letzten CONFIRM_SESSIONS Einheiten alle Sätze das obere Ende erreicht haben
 *   und kein Satz am Limit war (RIR 0). Nur wenn letztes Mal alle geplanten Sätze mit demselben Gewicht erledigt wurden. Steigerung relativ (2,5 %), gerundet auf die verfügbaren Gewichtsstufen.
 * - Nie allein wegen der Kamera: Kamera-gezählte Sätze ohne eigene RIR-Angabe zählen nicht als Bestätigung.
 * - Sonst: 1 Wiederholung mehr bis zur Obergrenze. Am Limit oder schlechte Tagesform: halten.
 * Ohne Zusatzgewicht: Wiederholungen steigen bis Obergrenze + 5. Zeitübungen: +5 s bis + 30 s.
 * history: Sätze der letzten Einheiten, neueste zuerst (ein einzelnes Satz-Array wird als eine Einheit gelesen).
 */
export function suggestNext(
  planned: PlannedExercise,
  history: LoggedSet[][] | LoggedSet[] | null,
  opts: { lowReadiness?: boolean; steps?: WeightSteps } = {},
): Suggestion {
  const ex = exerciseById(planned.exerciseId);
  const sessions: LoggedSet[][] = !history
    ? []
    : Array.isArray(history[0])
      ? (history as LoggedSet[][])
      : [history as LoggedSet[]];
  const last = sessions[0] ?? null;
  const done = doneSets(last);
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
  const reachedTop = (s: LoggedSet[]) => {
    const d = doneSets(s);
    return (
      d.length > 0 &&
      Math.min(...d.map((x) => x.reps)) >= high &&
      !d.some((x) => x.rir === 0) &&
      Math.max(...d.map((x) => x.weight)) >= weight
    );
  };
  // Kamera allein reicht nicht: mindestens ein Satz selbst eingetragen oder mit RIR-Angabe
  const confirmedByUser = (s: LoggedSet[]) =>
    doneSets(s).some((x) => x.source !== "camera" || x.rir !== undefined);

  if (reachedTop(last)) {
    if (!confirmedByUser(last))
      return { reps: high, weight, reason: "rirNeeded" };
    const streak = sessions
      .slice(0, CONFIRM_SESSIONS)
      .filter((s) => reachedTop(s) && confirmedByUser(s)).length;
    if (streak >= CONFIRM_SESSIONS)
      return {
        reps: low,
        weight: round(weight + weightIncrease(ex, weight, opts.steps)),
        reason: "moreWeight",
      };
    return { reps: high, weight, reason: "confirm" };
  }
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
  const possible = EXERCISES.filter(
    (o) =>
      o.id !== ex.id &&
      !exclude.includes(o.id) &&
      !o.sport &&
      (o.needs.length === 0 || o.needs.some((n) => eq.includes(n))) &&
      !(profile.lifestyle === "heavy" && o.heavyLoad) &&
      allowedForHealth(o, profile.health),
  ).map((o) => ({
    o,
    same: (catalogById(o.id)?.primaryMuscles ?? []).some((m) =>
      mainMuscles.includes(m),
    ),
  }));
  const pattern = possible.filter((x) => x.o.pattern === ex.pattern);
  // Gibt es keine gleiche Bewegung, dann eine Kraftübung für denselben Hauptmuskel, nie Sprünge oder Sprints
  const strength: Exercise["pattern"][] = ["squat", "hinge", "lunge", "push_h", "push_v", "pull_h", "pull_v", "arms", "core", "calf"];
  return (
    pattern.length ? pattern : possible.filter((x) => x.same && strength.includes(x.o.pattern) && strength.includes(ex.pattern))
  )
    .sort((a, b) => Number(b.same) - Number(a.same))
    .map((x) => x.o)
    .slice(0, 4);
}

/** Sätze je Muskel (Körperkarten-IDs) in einem Zeitraum, direkt (Hauptmuskel) und indirekt (Hilfsmuskel) getrennt. */
export function setsPerMuscleSplit(
  logs: WorkoutLog[],
  from: Date,
  to: Date,
): Record<string, { direct: number; indirect: number }> {
  const out: Record<string, { direct: number; indirect: number }> = {};
  const add = (m: string, k: "direct" | "indirect", n: number) => {
    out[m] = out[m] ?? { direct: 0, indirect: 0 };
    out[m][k] += n;
  };
  for (const log of logs) {
    const d = new Date(log.date);
    if (d < from || d >= to) continue;
    for (const e of log.exercises) {
      const c = catalogById(e.exerciseId);
      if (!c) continue;
      const n = e.sets.filter((s) => s.done).length;
      if (!n) continue;
      c.primaryMuscles.forEach((m) => add(m, "direct", n));
      c.secondaryMuscles.forEach((m) => add(m, "indirect", n));
    }
  }
  return out;
}

/** Gewichtete Summe (Hauptmuskel 1, Hilfsmuskel 0,5), für Vergleiche über die Zeit */
export function setsPerMuscle(
  logs: WorkoutLog[],
  from: Date,
  to: Date,
): Record<string, number> {
  const split = setsPerMuscleSplit(logs, from, to);
  return Object.fromEntries(
    Object.entries(split).map(([m, v]) => [m, v.direct + v.indirect * 0.5]),
  );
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
