import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createOnboardingStore, HEALTH, parseOnboarding } from '../src/lib/onboardingDraft';
import { generatePlan } from '../src/lib/planGenerator';
import { gainSeries, workoutsPerWeek } from '../src/lib/progress';
import { alternativesFor } from '../src/lib/training';
import { isPlannedDay, mondayOf, sessionOn, swapExercise, upcoming, weekdayOf } from '../src/lib/schedule';
import type { Profile, WorkoutLog } from '../src/lib/types';

const profile: Profile = {
  goal: 'fitness',
  lifestyle: 'sitting',
  sportCategory: 'none',
  experience: 'mid',
  level: 'intermediate',
  daysPerWeek: 3,
  sessionMinutes: 30,
  location: 'home',
  equipment: ['bodyweight', 'dumbbells'],
  ageGroup: '30-39',
  sex: 'male',
  consentAt: '2026-12-01T10:00:00Z',
};
const plan = { ...generatePlan(profile), suggestedWeekdays: [0, 2, 4] };
const MONDAY = '2026-12-21';
const log = (date: Date, dayId = plan.days[0].id, weight = 10): WorkoutLog => ({
  id: date.toISOString(),
  dayId,
  date: date.toISOString(),
  durationMin: 30,
  exercises: [{ exerciseId: 'goblet_squat', sets: [{ reps: 10, weight, done: true }] }],
});

test('Woche: beginnt am Montag, auch über den Jahreswechsel', () => {
  assert.equal(weekdayOf(MONDAY), 0);
  assert.equal(mondayOf('2026-12-27'), MONDAY);
  assert.equal(mondayOf('2027-01-02'), '2026-12-28');
});

test('Woche: Vergangenes ist nie geplant, heute nur vor dem Training', () => {
  assert.equal(isPlannedDay(plan, [], MONDAY, '2026-12-22'), false);
  assert.equal(isPlannedDay(plan, [], MONDAY, MONDAY), true);
  assert.equal(isPlannedDay(plan, [log(new Date(2026, 11, 21, 18))], MONDAY, MONDAY), false);
  assert.equal(isPlannedDay(plan, [], '2026-12-22', MONDAY), false);
  assert.equal(isPlannedDay(null, [], MONDAY, MONDAY), false);
});

test('Woche: Einheiten folgen der Reihe nach auf die Trainingstage', () => {
  const list = upcoming(plan, [], MONDAY);
  assert.deepEqual(list.map((x) => x.date), ['2026-12-21', '2026-12-23', '2026-12-25'].slice(0, plan.days.length));
  for (const x of list) assert.equal(sessionOn(plan, [], x.date!, MONDAY)?.id, x.day.id);
  assert.equal(sessionOn(plan, [], '2026-12-22', MONDAY), null);
});

test('Woche: ohne feste Tage (Schichtdienst) gibt es kein Datum', () => {
  const list = upcoming({ ...plan, suggestedWeekdays: [] }, [], MONDAY);
  assert.equal(list.length, plan.days.length);
  assert.ok(list.every((x) => !x.date));
});

test('Plan: Tauschen behält Sätze und Pause, ändert die Zählweise und legt nichts doppelt an', () => {
  const day = { ...plan.days[0], exercises: [{ ...plan.days[0].exercises[0], exerciseId: 'pushup', reps: 12 }, { ...plan.days[0].exercises[0], exerciseId: 'bw_squat', reps: 12 }] };
  const plank = swapExercise(day, 'pushup', 'plank').exercises[0];
  assert.deepEqual(plank, { ...day.exercises[0], exerciseId: 'plank', reps: 30 });
  assert.equal(swapExercise(day, 'pushup', 'pike_pushup').exercises[0].reps, 12);
  assert.equal(swapExercise(day, 'pushup', 'bw_squat'), day);
});

test('Fortschritt: Verlauf von alt nach neu, Trainings je Woche', () => {
  const now = new Date(2026, 11, 25, 12);
  const logs = [log(new Date(2026, 11, 23, 18), 'a', 14), log(new Date(2026, 11, 14, 18), 'a', 12), log(new Date(2026, 8, 1, 18), 'a', 5)];
  const gain = { exerciseId: 'goblet_squat', kind: 'weight' } as Parameters<typeof gainSeries>[1];
  assert.deepEqual(gainSeries(logs, gain, now), [12, 14]);
  assert.deepEqual(workoutsPerWeek(logs, 3, now).map((w) => w.n), [0, 1, 1]);
});

test('Einrichtung: geht bei der ersten fehlenden Antwort weiter', () => {
  const answers = { goal: 'fitness', lifestyle: 'sitting', sportCategory: 'none' };
  assert.equal(parseOnboarding(JSON.stringify({ step: 6, answers }))?.step, 3);
  assert.equal(parseOnboarding(JSON.stringify({ step: 2, answers }))?.step, 2);
  assert.equal(parseOnboarding('kaputt'), null);
  assert.equal(parseOnboarding(JSON.stringify({ step: 'x' })), null);
  const all = { ...answers, experience: 'mid', daysPerWeek: 3, sessionMinutes: 30, location: 'gym', ageGroup: '30-39', sex: 'male', consent: true };
  assert.equal(parseOnboarding(JSON.stringify({ step: 99, answers: all }))?.step, HEALTH);
});

test('Einrichtung: Gesundheitsangaben werden aus dem Zwischenstand verworfen', () => {
  const d = parseOnboarding(JSON.stringify({ step: 1, answers: { goal: 'fitness', health: { conditions: ['asthma'] } } }));
  assert.deepEqual(d?.answers, { goal: 'fitness' });
});

test('Einrichtung: nach dem Löschen bleibt nichts zurück', async () => {
  const data = new Map<string, string>();
  const slow = () => new Promise((r) => setTimeout(r, 5));
  const kv = {
    getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      await slow();
      data.set(k, v);
    },
    removeItem: async (k: string) => {
      data.delete(k);
    },
  };
  const store = createOnboardingStore(kv as Parameters<typeof createOnboardingStore>[0], 'k');
  store.set({ step: 1, answers: { goal: 'fitness' } });
  await store.set(null);
  assert.equal(data.size, 0);
  assert.equal(store.get(), null);
});

test('Tauschen: ohne Geräte gibt es für die Kniebeuge eine ruhige Kraftübung, keine Sprünge', () => {
  const ids = alternativesFor('bw_squat', { ...profile, equipment: ['bodyweight'] }).map((e) => e.id);
  assert.deepEqual(ids, ['split_squat', 'walking_lunge']);
  assert.deepEqual(alternativesFor('calf_raise', { ...profile, equipment: ['bodyweight'] }), []);
});
