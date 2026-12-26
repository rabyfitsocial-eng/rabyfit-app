import assert from 'node:assert/strict';
import { test } from 'node:test';

import { catalogById } from '../src/lib/catalog';
import { adviceFor, limiting, localDay, readinessScore, recentMuscleLoad } from '../src/lib/readiness';

test('Tages-Check: Zahl ist der Durchschnitt der 4 Angaben', () => {
  assert.equal(readinessScore({ form: 4, sleep: 3, muscles: 4, load: 4 }), 75);
  assert.equal(readinessScore({ form: 5, sleep: 5, muscles: 5, load: 5 }), 100);
  assert.equal(readinessScore({ form: 1, sleep: 1, muscles: 1, load: 1 }), 20);
});

test('Tages-Check: Empfehlung nach Regeln', () => {
  assert.equal(adviceFor({ form: 4, sleep: 4, muscles: 4, load: 4 }), 'train');
  assert.equal(adviceFor({ form: 4, sleep: 2, muscles: 4, load: 4 }), 'trainLighter', 'ein Wert 2 bremst');
  assert.equal(adviceFor({ form: 5, sleep: 1, muscles: 5, load: 5 }), 'recover', 'ein Wert 1 heißt Erholung');
  assert.equal(adviceFor({ form: 3, sleep: 3, muscles: 3, load: 3 }), 'trainLighter');
  assert.equal(adviceFor({ form: 2, sleep: 2, muscles: 3, load: 2 }), 'recover');
});

test('Tages-Check: Grund ist die niedrigste Angabe, aber nur bei 1 oder 2', () => {
  const c = { form: 4, sleep: 3, muscles: 5, load: 4 };
  assert.deepEqual(limiting(c), []);
  assert.deepEqual(limiting({ ...c, load: 1, sleep: 2 }), ['load']);
  assert.deepEqual(limiting({ ...c, form: 2, muscles: 2 }), ['form', 'muscles']);
});

test('Tages-Check: lokales Datum und Muskelbelastung', () => {
  assert.equal(localDay(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
  const now = new Date('2026-12-17T12:00:00Z');
  const logs = [
    { id: '1', dayId: 'a', date: '2026-12-16T18:00:00Z', durationMin: 30, exercises: [{ exerciseId: 'pushup', sets: [{ reps: 10, weight: 0, done: true }, { reps: 10, weight: 0, done: true }, { reps: 10, weight: 0, done: false }] }] },
    { id: '2', dayId: 'b', date: '2026-12-01T18:00:00Z', durationMin: 30, exercises: [{ exerciseId: 'bw_squat', sets: [{ reps: 10, weight: 0, done: true }] }] },
  ];
  const load = recentMuscleLoad(logs, catalogById, now);
  assert.deepEqual(load, [{ muscle: 'pectorals', sets: 2 }, { muscle: 'triceps', sets: 1 }]);
});
