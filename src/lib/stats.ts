import type { WorkoutLog } from "./types";

export function startOfWeek(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/** Wochen in Folge mit mindestens einem Training (inkl. aktueller Woche, falls schon trainiert). */
export function weekStreak(logs: WorkoutLog[], now = new Date()) {
  const weeks = new Set(
    logs.map((l) => startOfWeek(new Date(l.date)).getTime()),
  );
  let streak = 0;
  const cursor = startOfWeek(now);
  if (!weeks.has(cursor.getTime())) cursor.setDate(cursor.getDate() - 7);
  while (weeks.has(cursor.getTime())) {
    streak++;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

export function logsThisWeek(logs: WorkoutLog[], now = new Date()) {
  const start = startOfWeek(now).getTime();
  return logs.filter((l) => new Date(l.date).getTime() >= start);
}

export function totalVolume(log: WorkoutLog) {
  return log.exercises.reduce(
    (sum, e) =>
      sum +
      e.sets.filter((s) => s.done).reduce((a, s) => a + s.reps * s.weight, 0),
    0,
  );
}

/** Beste Leistung pro Übung: höchstes Gewicht eines erledigten Satzes, ohne Gewicht die meisten Wiederholungen. */
export function personalRecords(logs: WorkoutLog[]) {
  const best = new Map<
    string,
    { weight: number; reps: number; date: string }
  >();
  for (const log of logs) {
    for (const ex of log.exercises) {
      for (const s of ex.sets) {
        if (!s.done || (s.weight <= 0 && s.reps <= 0)) continue;
        const cur = best.get(ex.exerciseId);
        if (
          !cur ||
          s.weight > cur.weight ||
          (s.weight === cur.weight && s.reps > cur.reps)
        ) {
          best.set(ex.exerciseId, {
            weight: Math.max(0, s.weight),
            reps: s.reps,
            date: log.date,
          });
        }
      }
    }
  }
  return [...best.entries()].map(([exerciseId, v]) => ({ exerciseId, ...v }));
}

/** Sätze einer Übung aus den letzten n Einheiten, neueste zuerst (für Progression über mehrere Einheiten). */
export function recentSetsFor(logs: WorkoutLog[], exerciseId: string, n = 3) {
  const out: LoggedSetList[] = [];
  for (const log of logs) {
    const ex = log.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex) out.push(ex.sets);
    if (out.length >= n) break;
  }
  return out;
}
type LoggedSetList = WorkoutLog["exercises"][number]["sets"];

/** Letzte Werte einer Übung, um Sätze vorauszufüllen (einhändiges Logging). */
export function lastSetsFor(logs: WorkoutLog[], exerciseId: string) {
  for (const log of logs) {
    const ex = log.exercises.find((e) => e.exerciseId === exerciseId);
    // Übungen ohne erledigten Satz zählen nicht als „letztes Mal“
    if (ex?.sets.some((s) => s.done)) return ex.sets;
  }
  return null;
}
