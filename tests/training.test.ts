import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fitDayToMinutes, generatePlan } from '../src/lib/planGenerator';
import { alternativesFor, loadTrend, rpeFromRir, setsPerMuscle, suggestNext, weekStart } from '../src/lib/training';
import { lastSetsFor } from '../src/lib/stats';
import type { LoggedSet, PlannedExercise, Profile, WorkoutLog } from '../src/lib/types';

const sq: PlannedExercise = { exerciseId: 'back_squat', sets: 3, reps: 8, restSec: 120 };
const sets = (reps: number, weight: number, rir?: number): LoggedSet[] => [1, 2, 3].map(() => ({ reps, weight, done: true, rir }));

test('RPE aus RIR', () => {
  assert.equal(rpeFromRir(0), 10);
  assert.equal(rpeFromRir(2), 8);
  assert.equal(rpeFromRir(6), 6);
});

test('Doppelte Progression mit Langhantel', () => {
  assert.equal(suggestNext(sq, null).reason, 'first');
  // Obergrenze geschafft, nicht am Limit: +2,5 kg, zurück auf Untergrenze
  assert.deepEqual(suggestNext(sq, sets(8, 60, 2)), { reps: 6, weight: 62.5, reason: 'moreWeight' });
  // Noch nicht oben: 1 Wdh. mehr
  assert.deepEqual(suggestNext(sq, sets(6, 60)), { reps: 7, weight: 60, reason: 'moreReps' });
  // Am Limit und unter der Obergrenze: halten
  assert.deepEqual(suggestNext(sq, sets(7, 60, 0)), { reps: 7, weight: 60, reason: 'hold' });
  // Obergrenze nur mit RIR 0 geschafft: kein Gewichtssprung
  assert.notEqual(suggestNext(sq, sets(8, 60, 0)).reason, 'moreWeight');
  // Schlechte Tagesform: halten
  assert.equal(suggestNext(sq, sets(8, 60, 2), { lowReadiness: true }).reason, 'hold');
});

test('Steigerung nur, wenn alle geplanten Sätze erledigt sind', () => {
  const partial = (n: number, reps: number, weight: number): LoggedSet[] => [0, 1, 2].map((i) => ({ reps, weight, done: i < n, rir: 3 }));
  for (const n of [1, 2]) {
    const s = suggestNext(sq, partial(n, 8, 60));
    assert.deepEqual(s, { reps: 8, weight: 60, reason: 'hold' });
  }
  assert.equal(suggestNext(sq, partial(3, 8, 60)).reason, 'moreWeight');
  // Ein Satz leichter als die anderen: Gewicht halten
  assert.equal(suggestNext(sq, [...sets(8, 60).slice(0, 2), { reps: 8, weight: 50, done: true }]).reason, 'hold');
  // Zeitübung und Körpergewicht
  assert.equal(suggestNext({ exerciseId: 'plank', sets: 3, reps: 30, restSec: 60 }, partial(1, 30, 0)).reason, 'hold');
  assert.equal(suggestNext({ exerciseId: 'pushup', sets: 3, reps: 10, restSec: 60 }, partial(2, 10, 0)).reason, 'hold');
});

test('Letztes Mal: Trainings ohne erledigten Satz dieser Übung zählen nicht', () => {
  const l = (id: string, done: boolean): WorkoutLog => ({ id, dayId: 'd', date: id, durationMin: 1, exercises: [{ exerciseId: 'back_squat', sets: [{ reps: 5, weight: done ? 70 : 10, done }] }] });
  assert.equal(lastSetsFor([l('2', false), l('1', true)], 'back_squat')![0].weight, 70);
  assert.equal(lastSetsFor([l('2', false)], 'back_squat'), null);
});

test('Ohne Gewicht steigen Wiederholungen, gedeckelt', () => {
  const pu: PlannedExercise = { exerciseId: 'pushup', sets: 3, reps: 10, restSec: 60 };
  assert.equal(suggestNext(pu, sets(10, 0)).reps, 11);
  assert.equal(suggestNext(pu, sets(15, 0)).reason, 'hold');
});

const profile = {
  goal: 'muscle', level: 'intermediate', daysPerWeek: 3, location: 'gym', equipment: ['barbell', 'dumbbells', 'machines', 'bench', 'cable', 'pullupbar'],
  sessionMinutes: 60, lifestyle: 'standing', lang: 'de', sex: 'male', ageGroup: '30-39', experience: 'mid', sport: 'none',
} as unknown as Profile;

test('Alternativen: gleiche Bewegungsart, machbar, nicht die Übung selbst', () => {
  const alts = alternativesFor('back_squat', profile);
  assert.ok(alts.length > 0);
  assert.ok(alts.every((a) => a.pattern === 'squat' && a.id !== 'back_squat'));
  const home = alternativesFor('back_squat', { ...profile, equipment: [] } as Profile);
  assert.ok(home.every((a) => a.needs.length === 0 || a.needs.includes('bodyweight')));
});

test('Zeitwahl kürzt die Einheit, nie länger als geplant', () => {
  const day = generatePlan(profile).days[0];
  const short = fitDayToMinutes(day, 30);
  assert.ok(short.minutes <= 30);
  assert.ok(short.exercises.length >= 2);
  assert.equal(fitDayToMinutes(day, 60), day);
});

function log(date: Date, id: string, n: number): WorkoutLog {
  return { id: date.toISOString() + id, dayId: 'd', date: date.toISOString(), durationMin: 30, exercises: [{ exerciseId: id, sets: Array.from({ length: n }, () => ({ reps: 8, weight: 20, done: true })) }] };
}

test('Volumen je Muskel und Belastungssprung', () => {
  const now = new Date('2026-12-17T12:00:00');
  const ws = weekStart(now);
  const vol = setsPerMuscle([log(now, 'back_squat', 3)], ws, new Date(ws.getTime() + 7 * 86400000));
  assert.equal(Math.max(...Object.values(vol)), 3);
  const prev = [1, 2, 3, 4].map((w) => log(new Date(now.getTime() - w * 7 * 86400000), 'back_squat', 6));
  assert.equal(loadTrend([...prev, log(now, 'back_squat', 6)], now).jump, false);
  assert.equal(loadTrend([...prev, log(now, 'back_squat', 10)], now).jump, true);
});
