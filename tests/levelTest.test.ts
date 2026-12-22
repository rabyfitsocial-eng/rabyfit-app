import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bandFor, levelFrom, rate, testsToSkip, TESTS } from '../src/lib/levelTest';
import type { HealthCheck } from '../src/lib/health';
import type { AgeGroup, Sex } from '../src/lib/types';

const AGES: AgeGroup[] = ['16-19', '20-29', '30-39', '40-49', '50-59', '60+'];
const SEXES: Sex[] = ['male', 'female', 'unspecified'];

test('Level-Test: Grenzen sind sinnvoll (unten < oben) für alle Alters- und Geschlechtsgruppen', () => {
  for (const a of AGES)
    for (const s of SEXES)
      for (const id of ['pushups', 'sitToStand', 'plank', 'singleLeg'] as const) {
        const [low, high] = bandFor(id, a, s);
        assert.ok(low > 0 && low < high, `${id} ${a} ${s}: ${low}/${high}`);
      }
});

test('Level-Test: Bewertung und Gesamtstufe', () => {
  assert.equal(rate('pushups', 5, '20-29', 'male'), 1);
  assert.equal(rate('pushups', 20, '20-29', 'male'), 2);
  assert.equal(rate('pushups', 30, '20-29', 'male'), 3);
  assert.equal(rate('pushups', 16, '60+', 'male'), 3, 'Alter wird berücksichtigt');
  assert.equal(rate('reach', 3, '30-39', 'female'), 3);
  assert.equal(rate('reach', 0, '30-39', 'female'), 1);
  const r = (rating: 1 | 2 | 3) => ({ id: 'plank' as const, value: 0, rating });
  assert.equal(levelFrom([r(1), r(1), r(2)]), 'beginner');
  assert.equal(levelFrom([r(2), r(2), r(2)]), 'intermediate');
  assert.equal(levelFrom([r(3), r(3), r(2)]), 'advanced');
  assert.equal(levelFrom([]), 'beginner');
});

test('Level-Test: Gesundheits-Check lässt passende Tests weg', () => {
  const base: HealthCheck = { redFlags: [], conditions: [], injuries: [], consentAt: '' };
  assert.deepEqual(testsToSkip(undefined), []);
  assert.deepEqual(testsToSkip({ ...base, injuries: [{ region: 'knee', kinds: ['fracture'], status: 'recent' }] }), ['sitToStand', 'singleLeg']);
  assert.deepEqual(testsToSkip({ ...base, injuries: [{ region: 'knee', kinds: ['fracture'], status: 'old' }] }), []);
  assert.deepEqual(testsToSkip({ ...base, redFlags: ['chestPain'] }), TESTS);
  assert.deepEqual(testsToSkip({ ...base, redFlags: ['chestPain'], clearedAt: 'x' }), TESTS);
  assert.deepEqual(testsToSkip({ ...base, conditions: ['pregnancy'] }), TESTS);
});
