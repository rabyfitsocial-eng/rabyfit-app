import assert from 'node:assert/strict';
import { test } from 'node:test';

import { muscleAt } from '../src/lib/bodyMap';
import { HIT_KEYS, HIT_ROWS } from '../src/lib/bodyMapHits';
import { MUSCLE_GROUPS } from '../src/lib/muscles';

test('Körperkarte: Tippen trifft den richtigen Muskel', () => {
  assert.equal(muscleAt('front', 0.43, 0.24), 'pectorals');
  assert.equal(muscleAt('front', 0.47, 0.36), 'abdominals');
  assert.equal(muscleAt('front', 0.35, 0.6), 'quadriceps');
  assert.equal(muscleAt('back', 0.5, 0.22), 'trapezius_rhomboids');
  assert.equal(muscleAt('back', 0.5, 0.38), 'erector_spinae');
  assert.equal(muscleAt('back', 0.41, 0.48), 'gluteals');
  assert.equal(muscleAt('back', 0.38, 0.82), 'calves');
});

test('Körperkarte: neben der Figur passiert nichts', () => {
  assert.equal(muscleAt('front', 0.02, 0.02), null);
  assert.equal(muscleAt('back', 0.98, 0.98), null);
  assert.equal(muscleAt('front', -1, 2), null);
});

test('Körperkarte: jede Muskelgruppe mit eigener Fläche ist in ihrer Ansicht antippbar', () => {
  const withoutArea = ['spine_mobility', 'hip_mobility', 'full_body'];
  for (const view of ['front', 'back'] as const) {
    const ids = new Set(HIT_ROWS[view].join('').replace(/\./g, '').split('').map((k) => HIT_KEYS[k]));
    const expected = MUSCLE_GROUPS.filter((m) => m.view.includes(view) && !withoutArea.includes(m.id)).map((m) => m.id);
    assert.deepEqual([...ids].sort(), expected.sort());
  }
});
