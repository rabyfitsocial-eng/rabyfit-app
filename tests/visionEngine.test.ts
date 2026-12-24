import assert from "node:assert/strict";
import { test } from "node:test";

import {
  calibrationFrom,
  initialEngine,
  repThreshold,
  step,
  type Calibration,
} from "../src/lib/vision/engine";
import { evaluateSet, liveCue, summarize } from "../src/lib/vision/evaluate";
import { relativeOffset, safeAngle } from "../src/lib/vision/geometry";
import {
  PROFILES,
  profileById,
  profileForExercise,
} from "../src/lib/vision/profiles";
import { RULES, SOURCES } from "../src/lib/vision/ruleBook";
import {
  BODIES,
  LIGHT,
  project,
  pushPose,
  rng,
  squatPose,
  trajectory,
} from "../src/lib/vision/synthetic";

const good = { ...LIGHT.gut, baggy: false, dropRate: 0 };
const side = { yaw: 0, roll: 0, aspect: 9 / 16 };

function runSquat(
  opts: {
    bottom?: number;
    reps?: number;
    cal?: Calibration | null;
    refs?: number;
    body?: keyof typeof BODIES;
    aspect?: number;
    variantLean?: number;
    drop?: number;
    seed?: number;
  } = {},
) {
  const p = profileById("squat_bodyweight")!;
  const r = rng(opts.seed ?? 1);
  const cam = { ...side, aspect: opts.aspect ?? side.aspect };
  let st = initialEngine(opts.refs ?? 0);
  for (const f of trajectory(
    172,
    opts.bottom ?? 80,
    opts.reps ?? 5,
    1200,
    1000,
    600,
    60,
    r,
  )) {
    const { pts } = squatPose(
      BODIES[opts.body ?? "durchschnitt"],
      f.v,
      opts.variantLean ?? 0,
    );
    st = step(
      p,
      st,
      project(pts, cam, { ...good, dropRate: opts.drop ?? 0 }, r),
      f.t,
      cam.aspect,
      opts.cal,
    );
  }
  return { p, st };
}

test("Geometrie: keine Division durch null, ungültige Winkel = null", () => {
  assert.equal(safeAngle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }), null);
  assert.equal(
    safeAngle({ x: NaN, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }),
    null,
  );
  assert.equal(
    Math.round(safeAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })!),
    90,
  );
  assert.equal(
    relativeOffset({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }),
    null,
  );
  // Hüfte unterhalb der Linie (Bild-y nach unten) = positiv
  assert.ok(
    relativeOffset({ x: 0, y: 0.5 }, { x: 1, y: 0.5 }, { x: 0.5, y: 0.55 })! >
      0,
  );
});

test("Bildseitenverhältnis: Winkel stimmen in Hoch- und Querformat", () => {
  for (const aspect of [9 / 16, 3 / 4, 16 / 9]) {
    const { st } = runSquat({ aspect, reps: 3 });
    assert.equal(st.reps, 3, `aspect ${aspect}`);
    for (const rep of st.history)
      assert.ok(
        Math.abs(rep.turn - 80) <= 6,
        `Umkehrpunkt ${rep.turn} bei ${aspect}`,
      );
  }
});

test("Zählen: 5 Wiederholungen, Teilbewegung zählt nicht", () => {
  assert.equal(runSquat().st.reps, 5);
  assert.equal(runSquat({ bottom: 140 }).st.reps, 0);
});

test("Kalibrierung: 3 Referenzwiederholungen, nie als korrekt bewertet, Zählschwelle aus Bewegungsumfang", () => {
  const { p, st } = runSquat({ refs: 3, reps: 3, bottom: 95 });
  assert.equal(st.history.filter((r) => r.reference).length, 3);
  const evals = evaluateSet(p, st.history, null, undefined);
  assert.ok(
    evals.every(
      (e) => e.reference && e.targets.length === 0 && e.changes.length === 0,
    ),
  );
  const cal = calibrationFrom(p, st.history)!;
  assert.ok(cal.rom > 60 && cal.rom < 90, `ROM ${cal.rom}`);
  // Persönliche Zählschwelle liegt zwischen Ausgangsposition und Umkehrpunkt
  const thr = repThreshold(p, cal);
  assert.ok(thr < cal.top && thr > cal.bottom);
  // Mit Kalibrierung zählt eine eingeschränkte Person mit kleinerem Bewegungsumfang trotzdem
  const small = runSquat({
    cal: { ...cal, top: 172, bottom: 125, rom: 47 },
    bottom: 125,
  });
  assert.equal(small.st.reps, 5);
});

test("Bewertung getrennt: Zieltiefe einstellbar, Ziel aus Kalibrierung", () => {
  const { p, st } = runSquat({ bottom: 100 });
  const pilot = summarize(
    p,
    st.history,
    st.dropouts,
    null,
    undefined,
  ).checks.find((c) => c.key === "depth")!;
  const loose = summarize(p, st.history, st.dropouts, null, {
    depth: 45,
  }).checks.find((c) => c.key === "depth")!;
  assert.equal(pilot.ok, 0); // Pilotziel +15° nicht erreicht
  assert.equal(loose.ok, 5); // eigenes Ziel +45° erreicht
  assert.equal(loose.source, "user");
});

test("Oberkörper: keine feste Grenze, Veränderung nur relativ zur Referenz", () => {
  const p = profileById("squat_lowbar")!;
  // Low-Bar mit deutlich mehr Neigung als Bodyweight: ohne Referenz kein Hinweis
  const { st } = runSquat({ variantLean: 25 });
  const ev = evaluateSet(p, st.history, null, undefined);
  assert.ok(ev.every((e) => e.changes.every((c) => c.status !== "changed")));
  assert.ok(!p.changes.some((c) => c.threshold > 15));
});

test("Erkennung unsicher: kein Zählen, Ausfälle werden getrennt gezählt", () => {
  const { st } = runSquat({ drop: 0.6, seed: 3 });
  assert.ok(st.reps < 5);
  assert.ok(st.dropouts + st.reps <= 5);
  assert.ok(st.lostFrames > 0);
});

test("Liegestütz: normal, erhöht, Knie; Hüfte relativ zur Segmentlänge", () => {
  const cases = [
    { id: "pushup_standard", o: {} },
    { id: "pushup_incline", o: { incline: 1 } },
    { id: "pushup_knee", o: { kneeMode: true } },
  ];
  for (const c of cases) {
    const p = profileById(c.id)!;
    for (const sag of [0, 0.15]) {
      const r = rng(7);
      let st = initialEngine();
      for (const f of trajectory(170, 85, 4, 1000, 800, 500, 60, r)) {
        const { pts } = pushPose(BODIES.durchschnitt, f.v, { ...c.o, sag });
        st = step(
          p,
          st,
          project(pts, { yaw: 0, roll: 0, aspect: 16 / 9 }, good, r),
          f.t,
          16 / 9,
          null,
        );
      }
      assert.equal(st.reps, 4, `${c.id} sag ${sag}`);
      const line = summarize(
        p,
        st.history,
        st.dropouts,
        null,
        undefined,
      ).checks.find((x) => x.key === "bodyLine")!;
      if (sag === 0) assert.equal(line.ok, 4, `${c.id} gerade`);
      else assert.equal(line.ok, 0, `${c.id} durchhängend`);
    }
  }
});

test("Liegestütz im Stehen wird nicht gezählt (Lage-Prüfung)", () => {
  const p = profileById("pushup_standard")!;
  const r = rng(2);
  let st = initialEngine();
  for (const f of trajectory(172, 80, 3, 1200, 1000, 600, 60, r))
    st = step(
      p,
      st,
      project(squatPose(BODIES.durchschnitt, f.v).pts, side, good, r),
      f.t,
      side.aspect,
      null,
    );
  assert.equal(st.reps, 0);
});

test("Live-Hinweis: höchstens einer, Referenz und Tempo nie", () => {
  const { p, st } = runSquat({ bottom: 100, reps: 2 });
  const ev = evaluateSet(p, st.history, null, undefined);
  assert.equal(liveCue(p, ev[0]), "depthTarget");
  assert.equal(liveCue(p, { ...ev[0], reference: true }), null);
});

test("Profile: 6 Kniebeugen, 3 Liegestütze aktiv, Vision 2 nur Entwurf", () => {
  assert.equal(
    PROFILES.filter((p) => p.family === "squat" && p.status === "pilot").length,
    6,
  );
  assert.equal(
    PROFILES.filter((p) => p.family === "pushup" && p.status === "pilot")
      .length,
    3,
  );
  for (const id of [
    "lunge",
    "bulgarian",
    "deadlift_conventional",
    "deadlift_romanian",
    "overhead_press",
  ])
    assert.equal(profileById(id)?.status, "entwurf");
  assert.equal(profileForExercise("back_squat")?.id, "squat_highbar");
  assert.equal(profileForExercise("split_squat"), undefined);
});

test("Wissensbasis: jede Regel-ID eines Profils ist dokumentiert, nichts ist freigegeben oder validiert", () => {
  const ids = new Set(RULES.map((r) => r.ruleId));
  for (const p of PROFILES)
    for (const id of [
      p.counter.ruleId,
      ...p.targets.map((t) => t.ruleId),
      ...p.changes.map((c) => c.ruleId),
    ])
      assert.ok(ids.has(id), `${id} fehlt`);
  for (const r of RULES) {
    assert.equal(r.approvedBy, null);
    assert.notEqual(r.validation, "validiert");
    for (const s of r.sources)
      assert.ok(
        SOURCES.some((x) => x.id === s),
        `Quelle ${s}`,
      );
  }
});

test("Kamera zu schräg: weiter zählen, aber keine Winkel-Bewertung", () => {
  const p = profileById("squat_bodyweight")!;
  const r = rng(4);
  const cam = { yaw: 35, roll: 0, aspect: 9 / 16 };
  let st = initialEngine();
  for (const f of trajectory(172, 62, 4, 1200, 1000, 600, 60, r))
    st = step(
      p,
      st,
      project(squatPose(BODIES.durchschnitt, f.v).pts, cam, good, r),
      f.t,
      cam.aspect,
      null,
    );
  assert.equal(st.reps, 4);
  const depth = summarize(
    p,
    st.history,
    st.dropouts,
    null,
    undefined,
  ).checks.find((c) => c.key === "depth")!;
  assert.equal(depth.measured, 0);
});

test("Echtes Testvideo (eigene MO-Animation, Kamera schräg, 270×480): 6 von 6 gezählt, nichts bewertet", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const file = path.join(
    process.cwd(),
    "tests/fixtures/mo_kniebeuge_schraeg.json",
  );
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as [
    number,
    [number, number, number][],
  ][];
  const p = profileById("squat_bodyweight")!;
  let st = initialEngine();
  for (const [ts, l] of data)
    st = step(
      p,
      st,
      l.map(([x, y, v]) => ({ x, y, visibility: v })),
      ts,
      270 / 480,
      null,
    );
  assert.equal(st.reps, 6);
  assert.ok(st.history.every((r) => r.counter === "fallback"));
  const s = summarize(p, st.history, st.dropouts, null, undefined);
  assert.ok(s.checks.every((c) => c.measured === 0));
});

test("Brücke zur Live-Analyse: Referenz nie bewertet, Satz-Auswertung ohne Tempo-Bewertung", async () => {
  const { legacyRep, toSetSummary, offsetToLineDeg } =
    await import("../src/lib/vision/bridge");
  const { evaluateRep } = await import("../src/lib/vision/evaluate");
  assert.equal(offsetToLineDeg(0), 180);
  assert.ok(Math.abs(offsetToLineDeg(0.09) - 160) <= 1);
  // flach (Ziel verfehlt): Hinweis „tiefer“, Tipp depth
  const { p, st } = runSquat({ bottom: 115, reps: 3 });
  assert.equal(st.reps, 3);
  const ev = evaluateRep(p, st.history[0], null, undefined, st.history[0]);
  const rep = legacyRep("squat", st.history[0], ev) as {
    cues: string[];
    rated: boolean;
  };
  assert.ok(rep.rated && rep.cues.includes("goDeeper"));
  const s = toSetSummary(
    "squat",
    summarize(p, st.history, st.dropouts, null, undefined),
  );
  assert.equal(s.reps, 3);
  assert.equal(s.tip, "depth");
  assert.ok(!s.checks.some((c) => c.key === "tempo"));
  assert.equal(s.limits?.depth?.source, "pilot");
  // Kalibrierung: Referenzwiederholungen werden nicht markiert
  const c = runSquat({ refs: 3, reps: 3 });
  const r0 = c.st.history[0];
  assert.equal(r0.reference, true);
  assert.equal(
    (
      legacyRep(
        "squat",
        r0,
        evaluateRep(c.p, r0, null, undefined, undefined),
      ) as { rated: boolean }
    ).rated,
    false,
  );
});
