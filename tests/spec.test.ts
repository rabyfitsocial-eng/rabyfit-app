import assert from "node:assert/strict";
import { test } from "node:test";

import {
  initialSpec,
  stepSpec,
  VISION2_DRAFTS,
  type VisionSpec,
} from "../src/lib/pose/spec";
import { VISION_EXERCISES, VISION_RULES } from "../src/lib/pose/rules";
import type { Landmark } from "../src/lib/pose/squat";

const rad = (d: number) => (d * Math.PI) / 180;

/** Seitenansicht: Knöchel unten, Knie darüber, Hüfte im gewünschten Kniewinkel, Oberkörper aufrecht */
function legPose(kneeDeg: number): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0,
  }));
  const ankle = { x: 0.5, y: 0.9 };
  const knee = { x: 0.5, y: 0.7 };
  // Hüfte: Winkel am Knie zwischen Knöchel (nach unten) und Hüfte
  const a = rad(180 - kneeDeg);
  const hip = { x: knee.x - 0.2 * Math.sin(a), y: knee.y - 0.2 * Math.cos(a) };
  const sh = { x: hip.x, y: hip.y - 0.25 };
  for (const [i, p] of [
    [11, sh],
    [23, hip],
    [25, knee],
    [27, ankle],
    [13, sh],
    [15, sh],
  ] as const)
    lms[i] = { ...p, visibility: 1 };
  return lms;
}

/** Seitenansicht Arm: Schulter fest, Ellbogen darunter, Handgelenk im gewünschten Winkel */
function armPose(elbowDeg: number): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0,
  }));
  const sh = { x: 0.5, y: 0.4 };
  const el = { x: 0.5, y: 0.55 };
  const a = rad(180 - elbowDeg);
  const wr = { x: el.x + 0.15 * Math.sin(a), y: el.y + 0.15 * Math.cos(a) };
  const hip = { x: 0.5, y: 0.7 };
  for (const [i, p] of [
    [11, sh],
    [13, el],
    [15, wr],
    [23, hip],
  ] as const)
    lms[i] = { ...p, visibility: 1 };
  return lms;
}

function run(spec: VisionSpec, frames: Landmark[][], dt = 60) {
  let st = initialSpec();
  frames.forEach((f, i) => (st = stepSpec(spec, st, f, i * dt)));
  return st;
}

const squatLike: VisionSpec = {
  ...VISION2_DRAFTS.find((s) => s.id === "lunge")!,
  checks: [],
};

test("Daten-Regel: zählt Beugen und Strecken wie die Kniebeuge", () => {
  const rep = (bottom: number) => [
    ...[
      175,
      170,
      160,
      150,
      140,
      130,
      120,
      110,
      100,
      90,
      80,
      bottom,
      bottom,
    ].map(legPose),
    ...[90, 100, 110, 120, 130, 140, 150, 160, 170, 175, 175].map(legPose),
  ];
  const st = run(squatLike, [...rep(75), ...rep(75), ...rep(75)]);
  assert.equal(st.reps, 3);
});

test("Daten-Regel: Teilbewegung über der Zählschwelle zählt nicht", () => {
  const half = [175, 165, 150, 140, 135, 140, 150, 165, 175].map(legPose);
  assert.equal(run(squatLike, [...half, ...half]).reps, 0);
});

test("Daten-Regel: Drücken nach oben (Winkel wird größer) zählt", () => {
  const press = VISION2_DRAFTS.find((s) => s.id === "overheadPress")!;
  const rep = [
    80, 80, 90, 110, 130, 150, 165, 170, 170, 150, 120, 100, 85, 80,
  ].map(armPose);
  const st = run(press, [...rep, ...rep]);
  assert.equal(st.reps, 2);
  // Arm voll gestreckt: kein Hinweis „ganz durchdrücken“
  assert.ok(!st.history[0].cues.includes("pressFull"));
});

test("Daten-Regel: Hinweis bei zu wenig Tiefe (Ausfallschritt)", () => {
  const lunge = VISION2_DRAFTS.find((s) => s.id === "lunge")!;
  const shallow = [
    175, 170, 160, 150, 140, 130, 118, 115, 115, 130, 150, 165, 175, 175,
  ].map(legPose);
  const st = run(lunge, shallow, 120);
  assert.equal(st.reps, 1);
  assert.ok(st.history[0].cues.includes("goDeeper"));
});

test("Vision 2: Bewertung ist nicht aktiv, Schulterdrücken wird nur gemessen", () => {
  assert.equal(VISION_RULES.press.rated, false);
  for (const s of VISION2_DRAFTS) {
    assert.equal(s.status, "entwurf");
    if (s.id === "overheadPress") {
      for (const id of s.exercises) assert.equal(VISION_EXERCISES[id], "press");
      continue;
    }
    for (const id of s.exercises)
      assert.equal(
        VISION_EXERCISES[id],
        undefined,
        `${id} darf noch nicht aktiv sein`,
      );
  }
});
