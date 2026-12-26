import { areaOfPattern, type Area } from './areas';
import { exerciseById } from './exercises';
import { readinessScore, type CheckIn } from './readiness';
import { startOfWeek, totalVolume } from './stats';
import type { WorkoutLog } from './types';

export type Period = 'week' | 'month' | 'year';

export type Bucket = {
  /** Beginn des Abschnitts (lokale Zeit) */
  start: Date;
  workouts: number;
  /** Erledigte Sätze je Bereich */
  sets: Record<Area, number>;
};

export type PeriodSummary = {
  period: Period;
  start: Date;
  end: Date;
  buckets: Bucket[];
  workouts: number;
  minutes: number;
  sets: Record<Area, number>;
  volumeKg: number;
  activeDays: number;
  /** Durchschnitt der eigenen Tages-Checks im Zeitraum, null wenn keine */
  avgReadiness: number | null;
  checkIns: number;
  /** Trainings im gleichen Zeitraum davor (für den Vergleich) */
  previousWorkouts: number;
};

const emptySets = (): Record<Area, number> => ({ fitness: 0, recovery: 0, prevention: 0 });

/** Grenzen des aktuellen Zeitraums und Startpunkte der Balken. */
export function periodRange(period: Period, now = new Date()) {
  if (period === 'week') {
    const start = startOfWeek(now);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const starts = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return d;
    });
    return { start, end, starts };
  }
  if (period === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    // Balken = Kalenderwochen, die den Monat berühren (Beginn auf Monatsanfang gekürzt)
    const starts: Date[] = [new Date(start)];
    const cursor = startOfWeek(start);
    cursor.setDate(cursor.getDate() + 7);
    while (cursor < end) {
      starts.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 7);
    }
    return { start, end, starts };
  }
  const start = new Date(now.getFullYear(), 0, 1);
  const end = new Date(now.getFullYear() + 1, 0, 1);
  const starts = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), i, 1));
  return { start, end, starts };
}

function previousRange(period: Period, start: Date) {
  const prevStart = new Date(start);
  if (period === 'week') prevStart.setDate(prevStart.getDate() - 7);
  else if (period === 'month') prevStart.setMonth(prevStart.getMonth() - 1);
  else prevStart.setFullYear(prevStart.getFullYear() - 1);
  return { start: prevStart, end: start };
}

export function setsByArea(log: WorkoutLog) {
  const sets = emptySets();
  for (const ex of log.exercises) {
    const pattern = exerciseById(ex.exerciseId)?.pattern;
    if (!pattern) continue;
    sets[areaOfPattern(pattern)] += ex.sets.filter((s) => s.done).length;
  }
  return sets;
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Wertet Trainings und Tages-Checks für Woche, Monat oder Jahr aus. Nur eigene Angaben, keine Messung. */
export function summarize(logs: WorkoutLog[], checkins: CheckIn[], period: Period, now = new Date()): PeriodSummary {
  const { start, end, starts } = periodRange(period, now);
  const buckets: Bucket[] = starts.map((s) => ({ start: s, workouts: 0, sets: emptySets() }));
  const sets = emptySets();
  const days = new Set<string>();
  let workouts = 0;
  let minutes = 0;
  let volumeKg = 0;

  for (const log of logs) {
    const d = new Date(log.date);
    if (d < start || d >= end) continue;
    let idx = 0;
    for (let i = starts.length - 1; i >= 0; i--) {
      if (d >= starts[i]) {
        idx = i;
        break;
      }
    }
    const s = setsByArea(log);
    const b = buckets[idx];
    b.workouts++;
    for (const a of Object.keys(s) as Area[]) {
      b.sets[a] += s[a];
      sets[a] += s[a];
    }
    workouts++;
    minutes += log.durationMin;
    volumeKg += totalVolume(log);
    days.add(dayKey(d));
  }

  const inRange = checkins.filter((c) => {
    const [y, m, dd] = c.date.split('-').map(Number);
    const d = new Date(y, m - 1, dd);
    return d >= start && d < end;
  });
  const avgReadiness = inRange.length
    ? Math.round(inRange.reduce((sum, c) => sum + readinessScore(c), 0) / inRange.length)
    : null;

  const prev = previousRange(period, start);
  const previousWorkouts = logs.filter((l) => {
    const d = new Date(l.date);
    return d >= prev.start && d < prev.end;
  }).length;

  return {
    period,
    start,
    end,
    buckets,
    workouts,
    minutes,
    sets,
    volumeKg,
    activeDays: days.size,
    avgReadiness,
    checkIns: inRange.length,
    previousWorkouts,
  };
}

export type Gain = { exerciseId: string; kind: 'reps' | 'weight' | 'seconds'; delta: number; since: string };

/**
 * Größte Steigerung einer Übung in den letzten 8 Wochen: bester Satz der ersten gegen besten Satz der letzten Einheit.
 * Mit Gewicht zählt das Gewicht. Ist es gleich, zählen die Wiederholungen. Verglichen wird prozentual.
 * Ohne echte Steigerung gibt es kein Ergebnis, damit nichts schöngerechnet wird.
 */
export function bestGain(logs: WorkoutLog[], now = new Date()): Gain | null {
  const from = new Date(now);
  from.setDate(from.getDate() - 56);
  type Best = { weight: number; reps: number; date: string };
  const seen = new Map<string, { first: Best; last: Best }>();
  const sorted = logs
    .filter((l) => new Date(l.date) >= from && new Date(l.date) <= now)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  for (const log of sorted) {
    for (const ex of log.exercises) {
      const done = ex.sets.filter((s) => s.done && s.reps > 0);
      if (!done.length) continue;
      const top = done.reduce((a, s) => (s.weight > a.weight || (s.weight === a.weight && s.reps > a.reps) ? s : a));
      const best = { weight: top.weight, reps: top.reps, date: log.date };
      const cur = seen.get(ex.exerciseId);
      if (cur) cur.last = best;
      else seen.set(ex.exerciseId, { first: best, last: best });
    }
  }
  let result: (Gain & { rel: number }) | null = null;
  for (const [exerciseId, { first, last }] of seen) {
    const byWeight = first.weight > 0 && last.weight !== first.weight;
    // Vorher ohne, jetzt mit Gewicht (oder umgekehrt): nicht vergleichbar
    if (!byWeight && first.weight !== last.weight) continue;
    const a = byWeight ? first.weight : first.reps;
    const delta = (byWeight ? last.weight : last.reps) - a;
    const rel = delta / a;
    if (delta <= 0 || (result && rel <= result.rel)) continue;
    const kind = byWeight ? 'weight' : exerciseById(exerciseId)?.timed ? 'seconds' : 'reps';
    result = { exerciseId, kind, delta: Math.round(delta * 100) / 100, since: first.date, rel };
  }
  if (!result) return null;
  const { rel: _rel, ...gain } = result;
  return gain;
}

/** Verlauf zur größten Steigerung: bester Satz je Einheit der letzten 8 Wochen, älteste zuerst */
export function gainSeries(logs: WorkoutLog[], gain: Gain, now = new Date()): number[] {
  const from = new Date(now);
  from.setDate(from.getDate() - 56);
  return logs
    .filter((l) => new Date(l.date) >= from && new Date(l.date) <= now)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .flatMap((l) => {
      const done = l.exercises.find((e) => e.exerciseId === gain.exerciseId)?.sets.filter((s) => s.done && s.reps > 0) ?? [];
      return done.length ? [Math.max(...done.map((s) => (gain.kind === 'weight' ? s.weight : s.reps)))] : [];
    });
}

/** Trainings je Kalenderwoche, die laufende Woche zuletzt */
export function workoutsPerWeek(logs: WorkoutLog[], weeks = 8, now = new Date()): { start: Date; n: number }[] {
  return Array.from({ length: weeks }, (_, i) => {
    const start = startOfWeek(now);
    start.setDate(start.getDate() - 7 * (weeks - 1 - i));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start, n: logs.filter((l) => new Date(l.date) >= start && new Date(l.date) < end).length };
  });
}
