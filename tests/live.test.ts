import assert from "node:assert/strict";
import { test } from "node:test";

import {
  chainLength,
  closeRep,
  correctAspect,
  initialLive,
  stepLive,
} from "../src/lib/pose/live";
import { angle, type SquatRep } from "../src/lib/pose/squat";

const rep: SquatRep = {
  minKnee: 92,
  minThigh: 8,
  maxLean: 30,
  downMs: 1000,
  cues: ["chestUp"],
  rated: true,
};
const DEPTH = 0.5; // Meter
const SCALE = 2; // Meter je Bildhöhe

/** 1 s Stand, 1 s runter, 0,5 s halten, 1 s hoch. Schulter bewegt sich 0,5 m. */
function runRep(st = initialLive(), t0 = 0, dt = 60) {
  const depth = (t: number) =>
    (t < 1000
      ? 0
      : t < 2000
        ? (t - 1000) / 1000
        : t < 2500
          ? 1
          : t < 3500
            ? 1 - (t - 2500) / 1000
            : 0) * DEPTH;
  let done = false;
  const seen = new Set<string>();
  for (let t = 0; t <= 4000; t += dt) {
    const d = depth(t);
    st = stepLive(st, {
      t: t0 + t,
      y: 0.2 + d / SCALE,
      scale: SCALE,
      extended: d < 0.05,
    });
    seen.add(st.phase);
    if (!done && t > 3400) {
      st = closeRep(st, "squat", rep);
      done = true;
    }
  }
  return { st, seen };
}

test("Live: Phasen, Zeiten und Tempo einer Kniebeuge", () => {
  const { st, seen } = runRep();
  assert.deepEqual([...seen].sort(), ["down", "hold", "ready", "up"]);
  const r = st.reps[0];
  assert.ok(Math.abs(r.peakUp - 0.5) < 0.05, `Tempo ${r.peakUp}`);
  assert.ok(r.holdMs > 200 && r.holdMs < 700, `Halten ${r.holdMs}`);
  assert.ok(r.upMs > 700 && r.upMs < 1100, `Hoch ${r.upMs}`);
  assert.ok(Math.abs(Math.min(...st.samples.map((s) => s.h)) + DEPTH) < 0.03);
  assert.deepEqual(r.marks, [
    { key: "depth", ok: true },
    { key: "trunkChange", ok: false },
  ]);
});

test("Live: zweite Wiederholung übernimmt nichts von der ersten", () => {
  const a = runRep().st;
  const b = runRep(a, 4060).st;
  assert.equal(b.reps.length, 2);
  assert.ok(b.reps[1].from > b.reps[0].to);
  assert.ok(Math.abs(b.reps[1].upMs - b.reps[0].upMs) < 150);
});

test("Live: unsichere Wiederholung wird nicht bewertet, Lücken erzeugen kein Tempo", () => {
  const { st } = runRep();
  assert.ok(
    closeRep(st, "squat", {
      ...rep,
      cues: [],
      rated: false,
    }).reps[1].marks.every((m) => m.ok === null),
  );
  const jump = stepLive(st, { t: 9000, y: 0.6, scale: SCALE, extended: false });
  assert.equal(jump.v, 0);
  assert.equal(
    stepLive(initialLive(), { t: 0, y: 0.2, scale: 0, extended: true }).samples
      .length,
    0,
    "ohne Maßstab keine Werte",
  );
});

test("Live: Bildformat verzerrt keine Winkel", () => {
  // Rechter Winkel in einem Hochkantbild 3:4, Punkte wie von der Erkennung (0..1 je Achse)
  const raw = [
    { x: 0.2 / 0.75, y: 0.2 },
    { x: 0.4 / 0.75, y: 0.4 },
    { x: 0.2 / 0.75, y: 0.6 },
  ];
  assert.ok(Math.abs(angle(raw[0], raw[1], raw[2]) - 90) > 10);
  const [a, b, c] = correctAspect(raw, 0.75);
  assert.ok(Math.abs(angle(a, b, c) - 90) < 0.01);
  assert.ok(
    chainLength(
      Array.from({ length: 33 }, (_, i) => ({ x: 0, y: i / 100 })),
      "left",
    ) > 0,
  );
});
