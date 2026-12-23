import assert from "node:assert/strict";
import { test } from "node:test";

import { closeRep, initialLive, stepLive } from "../src/lib/pose/live";
import { initialPress, measurePress, stepPress } from "../src/lib/pose/press";
import type { Landmark } from "../src/lib/pose/squat";
import { summarizePress } from "../src/lib/pose/summary";

/** Seitenansicht: Schulter fest, Ellbogen und Hand frei (Bildkoordinaten, y nach unten) */
function pose(el: [number, number], wr: [number, number]): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const set = (i: number, x: number, y: number) => (lms[i] = { x, y, visibility: 1 });
  set(11, 0.5, 0.4);
  set(13, ...el);
  set(15, ...wr);
  set(23, 0.5, 0.65);
  return lms;
}
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** u = 0: Hand an der Schulter, u = 1: Arm oben gestreckt */
const press = (u: number) => {
  const a = mix(-0.5, Math.PI / 2, u); // Oberarm von leicht unten vorn bis senkrecht oben
  const el: [number, number] = [0.5 + 0.13 * Math.cos(a), 0.4 - 0.13 * Math.sin(a)];
  return pose(el, [el[0], el[1] - 0.12]);
};
const hang = pose([0.5, 0.53], [0.5, 0.65]);
const ramp = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => press(mix(from, to, (i + 1) / n)));
const rep = [...ramp(0, 1, 12), ...ramp(1, 1, 4), ...ramp(1, 0, 14), ...ramp(0, 0, 8)];

function run(frames: Landmark[][], dt = 80) {
  let st = initialPress();
  let live = initialLive("press");
  frames.forEach((lms, i) => {
    const f = measurePress(lms);
    const before = st.reps;
    st = stepPress(st, lms, f, i * dt);
    if (f.racked) {
      live = stepLive(live, { t: i * dt, y: -lms[15].y, scale: 1.8, extended: st.spec.top !== null && f.elbow < -st.spec.top + 15 });
      if (st.reps > before) live = closeRep(live, "press", st.lastRep!);
    }
  });
  return { st, live };
}

test("Schulterdrücken: zählt jede volle Wiederholung", () => {
  assert.equal(run([...ramp(0, 0, 8), ...rep, ...rep, ...rep]).st.reps, 3);
});

test("Schulterdrücken: hängende Arme und das Hochnehmen zählen nicht", () => {
  const up = Array.from({ length: 10 }, (_, i) => pose([0.5 + 0.02 * i * 0.5, 0.53], [mix(0.5, 0.62, i / 9), mix(0.65, 0.42, i / 9)]));
  const { st } = run([...Array(10).fill(hang), ...up, ...ramp(0, 0, 8), ...rep, ...[...up].reverse(), ...Array(10).fill(hang)]);
  assert.equal(st.reps, 1);
});

test("Schulterdrücken: halbe Bewegung zählt nicht", () => {
  assert.equal(run([...ramp(0, 0, 8), ...ramp(0, 0.4, 8), ...ramp(0.4, 0, 8)]).st.reps, 0);
});

test("Schulterdrücken: nur Messwerte, keine Bewertung und kein Hinweis", () => {
  const { st, live } = run([...ramp(0, 0, 8), ...rep, ...rep]);
  assert.ok(st.spec.history.every((r) => !r.rated && r.cues.length === 0));
  const [r] = live.reps;
  assert.deepEqual(r.marks, []);
  assert.ok(r.bottom > 165, `Ellbogen oben ${r.bottom}`);
  assert.ok(r.body < 5);
  assert.ok(r.downMs > 500 && r.downMs < 1300, `Zeit nach oben ${r.downMs}`);
  assert.ok(r.upMs > 600 && r.upMs < 1500, `Zeit nach unten ${r.upMs}`);
  assert.ok(r.peakUp > 0.2, `Tempo ${r.peakUp}`);
  const s = summarizePress(st.spec.history, st.reps);
  assert.deepEqual([s.rated, s.checks.length, s.tip], [0, 0, "measureOnly"]);
});

test("Schulterdrücken: abgebrochener Versuch zählt nicht zur nächsten Wiederholung", () => {
  const { live } = run([...ramp(0, 0, 8), ...rep, ...ramp(0, 0.4, 8), ...ramp(0.4, 0, 8), ...ramp(0, 0, 10), ...rep]);
  assert.equal(live.reps.length, 2);
  const [a, b] = live.reps;
  assert.ok(b.to - b.from < (a.to - a.from) * 1.3, `${a.to - a.from} / ${b.to - b.from}`);
});
