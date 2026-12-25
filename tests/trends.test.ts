import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addWaterTo, dailyValues, trendOf, type TrendData } from '../src/lib/trends';

const empty: TrendData = { checkins: [], sleep: [], logs: [], diary: [], water: { date: '', ml: 0 }, waterDays: {} };

test('Wasser: der Vortag wandert in den Verlauf', () => {
  let s = addWaterTo({ date: '', ml: 0 }, {}, 250, '2026-12-24');
  assert.deepEqual(s, { water: { date: '2026-12-24', ml: 250 }, days: {} });
  s = addWaterTo(s.water, s.days, 250, '2026-12-24');
  s = addWaterTo(s.water, s.days, 250, '2026-12-25');
  assert.deepEqual(s, { water: { date: '2026-12-25', ml: 250 }, days: { '2026-12-24': 500 } });
  s = addWaterTo(s.water, s.days, -500, '2026-12-25');
  assert.equal(s.water.ml, 0, 'nie unter 0');
  assert.deepEqual(addWaterTo(s.water, { '2024-01-01': 900, ...s.days }, 250, '2026-12-26').days, { '2026-12-24': 500 }, 'leere und uralte Tage fallen weg');
  assert.deepEqual([...dailyValues('water', { ...empty, water: { date: '2026-12-25', ml: 750 }, waterDays: s.days })], [['2026-12-24', 500], ['2026-12-25', 750]]);
});

test('Tageswerte: Tage ohne Eintrag fehlen', () => {
  const food = { id: 'a', name: 'a', source: 'own' as const, per100: { kcal: 200, protein: 0, carbs: 0, fat: 0 } };
  const d: TrendData = {
    ...empty,
    checkins: [{ date: '2026-12-25', form: 4, sleep: 3, muscles: 4, load: 4 }],
    diary: [{ id: '1', date: '2026-12-25', meal: 'lunch', food, grams: 100 }, { id: '2', date: '2026-12-25', meal: 'dinner', food, grams: 200 }],
    logs: [new Date(2026, 11, 25, 9), new Date(2026, 11, 25, 18)].map((x, i) => ({ id: String(i), dayId: 'a', date: x.toISOString(), durationMin: 30, exercises: [] })),
    sleep: [{ id: 'm', day: '2026-12-25', kind: 'main', minutes: 400, source: 'manual' }, { id: 'n', day: '2026-12-25', kind: 'nap', minutes: 20, source: 'manual' }, { id: 'o', day: '2026-12-24', kind: 'nap', minutes: 20, source: 'manual' }],
  };
  const got = (['form', 'kcal', 'training', 'sleep', 'water'] as const).map((m) => [...dailyValues(m, d)]);
  assert.deepEqual(got, [[['2026-12-25', 75]], [['2026-12-25', 600]], [['2026-12-25', 60]], [['2026-12-25', 420]], []]);
});

test('Zeitraum: Durchschnitt der eingetragenen Tage, Training als Summe', () => {
  const v = new Map([['2026-12-20', 10], ['2026-12-21', 60], ['2026-12-23', 80], ['2026-11-02', 50]]);
  const w = trendOf('form', v, 'week', '2026-12-25');
  assert.deepEqual(w.buckets.map((b) => b.value), [60, 0, 80, 0, 0, 0, 0]);
  assert.deepEqual([w.value, w.days], [70, 2]);
  assert.equal(trendOf('training', v, 'week', '2026-12-25').value, 140);
  const y = trendOf('form', v, 'year', '2026-12-25');
  assert.deepEqual([y.buckets[10].value, y.buckets[11].value, y.buckets[0].days], [50, 50, 0]);
  assert.equal(trendOf('training', v, 'year', '2026-12-25').buckets[11].value, 150);
  assert.equal(trendOf('form', new Map(), 'week', '2026-12-25').value, null);
});
