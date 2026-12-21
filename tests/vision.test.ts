import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assessQuality } from '../src/lib/pose/quality';
import { initialPushup, measurePushup, stepPushup } from '../src/lib/pose/pushup';
import { VISION_RULES, visionKindFor } from '../src/lib/pose/rules';
import type { Landmark } from '../src/lib/pose/squat';
import { summarizePushup } from '../src/lib/pose/summary';

/** Liegestütz seitlich: Schulter, Ellbogen, Handgelenk, Hüfte, Knöchel (links). hipOffset > 0 = Hüfte hängt durch. */
function pushPose(elbowDeg: number, hipOffset = 0, vis = 0.9): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
  const wrist = { x: 0.3, y: 0.8 };
  // Oberarm 0.12, Unterarm 0.12; Ellbogen hinter dem Handgelenk, Winkel am Ellbogen = elbowDeg
  const forearm = (-80 * Math.PI) / 180; // Unterarm fast senkrecht
  const elbow = { x: wrist.x + 0.12 * Math.cos(forearm + Math.PI), y: wrist.y - 0.12 * Math.abs(Math.sin(forearm)) };
  const dir = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x) - ((180 - elbowDeg) * Math.PI) / 180 + Math.PI;
  const shoulder = { x: elbow.x + 0.12 * Math.cos(dir), y: elbow.y + 0.12 * Math.sin(dir) };
  const ankle = { x: shoulder.x + 0.55, y: shoulder.y + 0.12 };
  const hip = { x: (shoulder.x + ankle.x) / 2, y: (shoulder.y + ankle.y) / 2 + hipOffset };
  Object.assign(lms, { 11: { ...shoulder, visibility: vis }, 13: { ...elbow, visibility: vis }, 15: { ...wrist, visibility: vis }, 23: { ...hip, visibility: vis }, 27: { ...ankle, visibility: vis } });
  return lms;
}

const pushRep = (bottom: number, hip = 0, steps = 15) => {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) out.push([170 - ((170 - bottom) * i) / steps, hip]);
  for (let i = steps; i >= 0; i--) out.push([170 - ((170 - bottom) * i) / steps, hip]);
  for (let i = 0; i < 4; i++) out.push([170, hip]);
  return out;
};
function runPush(seq: [number, number][]) {
  let st = initialPushup();
  seq.forEach(([e, h], i) => (st = stepPushup(st, measurePushup(pushPose(e, h)), i * 50)));
  return st;
}

test('Liegestütz: Messung Ellbogen und Körperlinie', () => {
  for (const e of [170, 120, 90]) assert.ok(Math.abs(measurePushup(pushPose(e)).elbow - e) < 1.5, `Ellbogen ${e}`);
  assert.ok(measurePushup(pushPose(90)).bodyLine > 175);
  assert.equal(measurePushup(pushPose(90, 0.06)).hip, 'low');
  assert.equal(measurePushup(pushPose(90, -0.06)).hip, 'high');
});

test('Liegestütz: zählen und Hinweise', () => {
  const st = runPush([...pushRep(85), ...pushRep(85)]);
  assert.equal(st.reps, 2);
  assert.equal(st.goodReps, 2);
  assert.deepEqual(runPush(pushRep(105)).lastRep?.cues, ['goDeeper']);
  assert.ok(runPush(pushRep(85, 0.08)).lastRep?.cues.includes('hipsSag'));
  assert.ok(runPush(pushRep(85, -0.08)).lastRep?.cues.includes('hipsHigh'));
  assert.equal(runPush(pushRep(135)).reps, 0, 'Wippen zählt nicht');
});

test('Qualitäts-Ampel täuscht keine Bewertung vor', () => {
  assert.equal(assessQuality('pushup', null).quality, 'none');
  assert.equal(assessQuality('pushup', pushPose(90)).quality, 'good');
  assert.equal(assessQuality('pushup', pushPose(90, 0, 0.6)).quality, 'limited');
  assert.equal(assessQuality('pushup', pushPose(90, 0, 0.3)).reason, 'jointsHidden');
  // Stehend statt Liegestütz-Position
  const standing = pushPose(170).map((p) => ({ ...p, x: p.y, y: p.x }));
  assert.equal(assessQuality('pushup', standing).reason, 'wrongPosition');
});

test('Satz-Auswertung ohne Prozentwert, mit „ab Wiederholung“', () => {
  const st = runPush([...pushRep(85), ...pushRep(85), ...pushRep(85), ...pushRep(105), ...pushRep(105)]);
  const s = summarizePushup(st.history, st.reps);
  const depth = s.checks.find((c) => c.key === 'depth')!;
  assert.equal(depth.inRange, 3);
  assert.equal(depth.total, 5);
  assert.equal(depth.status, 'hint');
  assert.equal(depth.fromRep, 4);
  assert.equal(s.tip, 'depth');
  assert.equal(summarizePushup([], 0).tip, 'noRating');
});

test('Regeldatei: alles vorläufig, nur bekannte Übungen', () => {
  assert.equal(VISION_RULES.squat.status, 'vorläufig');
  assert.equal(VISION_RULES.pushup.status, 'vorläufig');
  assert.equal(visionKindFor('pushup'), 'pushup');
  assert.equal(visionKindFor('bench'), undefined);
});

import { initialStable, smoothLandmarks, stabilize } from '../src/lib/pose/filter';

test('Glättung und ruhige Ampel', () => {
  const a = [{ x: 0.5, y: 0.5, visibility: 1 }];
  const b = [{ x: 0.6, y: 0.5, visibility: 1 }];
  assert.ok(Math.abs(smoothLandmarks(a, b)[0].x - 0.56) < 1e-9);
  assert.equal(smoothLandmarks(a, [{ x: 0.9, y: 0.5, visibility: 1 }])[0].x, 0.9, 'großer Sprung direkt');
  let s = initialStable();
  for (let i = 0; i < 4; i++) s = stabilize(s, 'good', 'ok');
  assert.equal(s.shown, 'none', 'noch nicht umgeschaltet');
  s = stabilize(s, 'good', 'ok');
  assert.equal(s.shown, 'good');
  s = stabilize(s, 'none', 'jointsHidden');
  s = stabilize(s, 'none', 'jointsHidden');
  assert.equal(s.shown, 'good');
  s = stabilize(s, 'none', 'jointsHidden');
  assert.equal(s.shown, 'none', 'Verschlechterung schneller');
});
