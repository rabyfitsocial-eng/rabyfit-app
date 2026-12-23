import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXERCISES } from '../src/lib/exercises';
import { areaOfPattern } from '../src/lib/areas';
import { bestGain, periodRange, summarize } from '../src/lib/progress';
import type { WorkoutLog } from '../src/lib/types';

const byArea = (a: string) => EXERCISES.find((e) => areaOfPattern(e.pattern) === a)!.id;

function log(date: Date, ex: [string, number][], minutes = 30): WorkoutLog {
  return {
    id: date.toISOString() + ex.length,
    dayId: 'd1',
    date: date.toISOString(),
    durationMin: minutes,
    exercises: ex.map(([exerciseId, n]) => ({
      exerciseId,
      sets: [...Array.from({ length: n }, () => ({ reps: 10, weight: 20, done: true })), { reps: 10, weight: 20, done: false }],
    })),
  };
}

// Mittwoch, 16.12.2026, 12 Uhr
const NOW = new Date(2026, 11, 16, 12);

test('Fortschritt: Zeiträume haben die richtige Anzahl Balken', () => {
  assert.equal(periodRange('week', NOW).starts.length, 7);
  assert.equal(periodRange('year', NOW).starts.length, 12);
  const m = periodRange('month', NOW);
  assert.equal(m.starts[0].getDate(), 1);
  assert.ok(m.starts.length >= 4 && m.starts.length <= 6);
  assert.equal(periodRange('week', NOW).start.getDay(), 1, 'Woche beginnt am Montag');
});

test('Fortschritt: Woche zählt Trainings, Sätze je Bereich und vergleicht mit Vorwoche', () => {
  const logs = [
    log(new Date(2026, 11, 14, 18), [[byArea('fitness'), 3], [byArea('recovery'), 2]]),
    log(new Date(2026, 11, 16, 7), [[byArea('prevention'), 4]], 20),
    log(new Date(2026, 11, 16, 19), [[byArea('fitness'), 1]], 15),
    log(new Date(2026, 11, 9, 18), [[byArea('fitness'), 3]]), // Vorwoche
  ];
  const s = summarize(logs, [], 'week', NOW);
  assert.equal(s.workouts, 3);
  assert.equal(s.minutes, 65);
  assert.equal(s.activeDays, 2);
  assert.deepEqual(s.sets, { fitness: 4, recovery: 2, prevention: 4 }, 'nur erledigte Sätze zählen');
  assert.equal(s.buckets[0].workouts, 1, 'Montag');
  assert.equal(s.buckets[2].workouts, 2, 'Mittwoch');
  assert.equal(s.previousWorkouts, 1);
  assert.equal(s.volumeKg, 10 * 20 * 10);
  assert.equal(s.avgReadiness, null);
});

test('Fortschritt: Jahr und Tagesform-Durchschnitt', () => {
  const logs = [log(new Date(2026, 0, 5), [[byArea('fitness'), 2]]), log(new Date(2025, 5, 5), [[byArea('fitness'), 2]])];
  const checkins = [
    { date: '2026-12-15', form: 4, sleep: 4, muscles: 4, load: 4 },
    { date: '2026-12-16', form: 3, sleep: 3, muscles: 3, load: 3 },
    { date: '2025-12-16', form: 1, sleep: 1, muscles: 1, load: 1 },
  ] as never[];
  const y = summarize(logs, checkins, 'year', NOW);
  assert.equal(y.workouts, 1);
  assert.equal(y.buckets[0].workouts, 1, 'Januar');
  assert.equal(y.previousWorkouts, 1);
  assert.equal(y.avgReadiness, 70);
  assert.equal(y.checkIns, 2);
  const m = summarize(logs, checkins, 'month', NOW);
  assert.equal(m.workouts, 0);
  assert.equal(m.avgReadiness, 70);
});

test('Fortschritt: größte Steigerung zählt nur echte Verbesserungen', () => {
  const at = (daysAgo: number, id: string, reps: number, weight: number, done = true): WorkoutLog => ({
    id: `${daysAgo}${id}`,
    dayId: 'd1',
    date: new Date(NOW.getTime() - daysAgo * 86400000).toISOString(),
    durationMin: 30,
    exercises: [{ exerciseId: id, sets: [{ reps, weight, done }] }],
  });
  assert.equal(bestGain([], NOW), null);
  assert.equal(bestGain([at(7, 'bw_squat', 8, 0)], NOW), null, 'nur eine Einheit');
  assert.equal(bestGain([at(7, 'bw_squat', 12, 0), at(1, 'bw_squat', 8, 0)], NOW), null, 'Rückschritt');
  const g = bestGain([at(1, 'bw_squat', 12, 0), at(30, 'bw_squat', 8, 0), at(90, 'bw_squat', 2, 0)], NOW)!;
  assert.deepEqual([g.exerciseId, g.kind, g.delta], ['bw_squat', 'reps', 4], 'älter als 8 Wochen zählt nicht');
  const w = bestGain([at(20, 'back_squat', 8, 40), at(1, 'back_squat', 6, 50)], NOW)!;
  assert.deepEqual([w.kind, w.delta], ['weight', 10]);
  assert.equal(bestGain([at(20, 'goblet_squat', 8, 0), at(1, 'goblet_squat', 8, 10)], NOW), null, 'nicht vergleichbar');
  assert.equal(bestGain([at(20, 'bw_squat', 8, 0), at(1, 'bw_squat', 12, 0, false)], NOW), null, 'nicht erledigt');
});
