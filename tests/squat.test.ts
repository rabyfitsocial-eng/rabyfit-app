import assert from 'node:assert/strict';
import { test } from 'node:test';

import { angle, initialSquat, leanFromVertical, measure, stepSquat, type Landmark } from '../src/lib/pose/squat';

/** Seitenansicht links: Knöchel fest, Kniewinkel und Oberkörperneigung vorgegeben */
function pose(kneeDeg: number, leanDeg: number, visibility = 0.9): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.1 }));
  const ankle = { x: 0.5, y: 0.9 };
  const knee = { x: 0.58, y: 0.72 }; // Schienbein leicht nach vorn
  const shin = Math.atan2(ankle.y - knee.y, ankle.x - knee.x);
  const thigh = shin + ((180 - kneeDeg) * Math.PI) / 180 * -1 + Math.PI;
  const hip = { x: knee.x + 0.2 * Math.cos(thigh), y: knee.y + 0.2 * Math.sin(thigh) };
  const r = (leanDeg * Math.PI) / 180;
  const shoulder = { x: hip.x + 0.3 * Math.sin(r) * Math.sign(knee.x - hip.x || 1), y: hip.y - 0.3 * Math.cos(r) };
  lms[23] = { ...hip, visibility };
  lms[25] = { ...knee, visibility };
  lms[27] = { ...ankle, visibility };
  lms[11] = { ...shoulder, visibility };
  return lms;
}

test('Geometrie: Winkel und Neigung', () => {
  assert.equal(Math.round(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })), 90);
  assert.equal(Math.round(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 })), 180);
  assert.equal(Math.round(leanFromVertical({ x: 0, y: 1 }, { x: 0, y: 0 })), 0);
  assert.equal(Math.round(leanFromVertical({ x: 0, y: 1 }, { x: 1, y: 0 })), 45);
  for (const k of [170, 120, 90, 70]) assert.ok(Math.abs(measure(pose(k, 20)).knee - k) < 1, `Knie ${k}`);
  assert.ok(Math.abs(measure(pose(90, 35)).lean - 35) < 1);
});

function run(seq: [number, number][], msPerFrame = 50) {
  let st = initialSquat();
  seq.forEach(([k, l], i) => (st = stepSquat(st, measure(pose(k, l)), i * msPerFrame)));
  return st;
}
const rep = (bottom: number, lean: number, steps = 20): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) out.push([175 - ((175 - bottom) * i) / steps, lean]);
  for (let i = steps; i >= 0; i--) out.push([175 - ((175 - bottom) * i) / steps, lean]);
  for (let i = 0; i < 5; i++) out.push([175, 10]);
  return out;
};

test('Kniebeuge: saubere Wiederholungen werden gezählt', () => {
  const st = run([...rep(75, 30), ...rep(75, 30), ...rep(75, 30)]);
  assert.equal(st.reps, 3);
  assert.equal(st.goodReps, 3);
  assert.equal(st.cue, 'good');
});

test('Kniebeuge: zu flach, zu weit vorgebeugt, zu schnell', () => {
  assert.deepEqual(run(rep(110, 30)).lastRep?.cues, ['goDeeper']);
  assert.ok(run(rep(75, 65)).lastRep?.cues.includes('chestUp'));
  assert.ok(run(rep(75, 30, 4)).lastRep?.cues.includes('slowDown'));
  assert.equal(run(rep(140, 20)).reps, 0, 'halbe Kniebeuge zählt nicht');
});

test('Kniebeuge: Person nicht im Bild', () => {
  let st = initialSquat();
  st = stepSquat(st, measure(pose(170, 10, 0.2)), 0);
  assert.equal(st.cue, 'notVisible');
});
