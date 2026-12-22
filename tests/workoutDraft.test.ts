import assert from "node:assert/strict";
import { test } from "node:test";

import type { KV } from "../src/lib/persistence";
import type { LoggedSet, PlanDay, PlannedExercise } from "../src/lib/types";
import {
  addActive,
  createDraftStore,
  doneSets,
  draftToLog,
  MAX_GAP_MS,
  parseDraft,
  reflowSets,
  totalSets,
  type WorkoutDraft,
} from "../src/lib/workoutDraft";

const ex = (exerciseId: string, sets = 3): PlannedExercise => ({
  exerciseId,
  sets,
  reps: 8,
  restSec: 60,
});
const day: PlanDay = {
  id: "d1",
  title: { de: "Ganzkörper", en: "Full body" },
  focus: "full",
  minutes: 45,
  cooldown: [],
  exercises: [ex("back_squat"), ex("bench"), ex("row_bb")],
};
const build = (e: PlannedExercise): LoggedSet[] =>
  Array.from({ length: e.sets }, () => ({ reps: 8, weight: 20, done: false }));
const fresh = (): WorkoutDraft => ({
  id: "w1",
  day,
  light: false,
  deload: false,
  minutes: null,
  swaps: {},
  sets: Object.fromEntries(day.exercises.map((e) => [e.exerciseId, build(e)])),
  activeMs: 0,
  savedAt: "2026-12-22T10:00:00.000Z",
  restEndsAt: null,
});
const tick = (d: WorkoutDraft, id: string, i: number): WorkoutDraft => ({
  ...d,
  sets: {
    ...d.sets,
    [id]: d.sets[id].map((s, j) => (j === i ? { ...s, done: true } : s)),
  },
});

test("Laufendes Training: 0 verlorene Sätze bei 50 Abbrüchen", async () => {
  let lost = 0;
  for (let run = 0; run < 50; run++) {
    const disk = new Map<string, string>();
    const kv: KV = {
      getItem: async (k) => disk.get(k) ?? null,
      // Schreiben dauert unterschiedlich lange
      setItem: (k, v) =>
        new Promise((r) =>
          setTimeout(() => {
            disk.set(k, v);
            r();
          }, run % 4),
        ),
      removeItem: async (k) => {
        disk.delete(k);
      },
    };
    let store = createDraftStore(kv, "w");
    let d = fresh();
    const stopAt = run % 9;
    let n = 0;
    for (const e of day.exercises)
      for (let i = 0; i < 3 && n <= stopAt; i++, n++) {
        d = tick(d, e.exerciseId, i);
        await store.set(d);
      }
    // Absturz: Arbeitsspeicher weg, nur der Handyspeicher bleibt
    store = createDraftStore(kv, "w");
    await store.load();
    lost += doneSets(d) - doneSets(store.get()!);
    assert.deepEqual(store.get(), d);
  }
  assert.equal(lost, 0);
});

test("Laufendes Training: schnelles Tippen, der letzte Stand liegt auf dem Handy", async () => {
  const disk = new Map<string, string>();
  const store = createDraftStore(
    {
      getItem: async (k) => disk.get(k) ?? null,
      setItem: async (k, v) => void disk.set(k, v),
      removeItem: async (k) => void disk.delete(k),
    },
    "w",
  );
  let d = fresh();
  const writes = [0, 1, 2].map((i) => store.set((d = tick(d, "bench", i))));
  await Promise.all(writes);
  assert.equal(doneSets(parseDraft(disk.get("w")!)!), 3);
  // Beenden direkt nach einer Eingabe: es bleibt nichts zurück
  void store.set(d);
  await store.set(null);
  assert.equal(disk.size, 0);
});

test("Laufendes Training: wird genau einmal zu einem Eintrag", () => {
  const d = { ...tick(fresh(), "bench", 0), activeMs: 25 * 60000 };
  const l = draftToLog(d);
  assert.equal(l.id, "w1");
  assert.equal(l.durationMin, 25);
  assert.equal(l.date, d.savedAt, "später gespeichert zählt zum Trainingstag");
  assert.deepEqual(
    l.exercises.map((e) => e.exerciseId),
    ["back_squat", "bench", "row_bb"],
  );
  assert.equal(totalSets(d), 9);
});

test("Laufendes Training: lange Unterbrechung zählt nicht als Trainingszeit", () => {
  assert.equal(addActive(1000, 0, 60000), 61000);
  assert.equal(addActive(0, 0, 5 * 3600 * 1000), MAX_GAP_MS);
  assert.equal(addActive(500, 1000, 0), 500, "Uhr zurückgestellt");
});

test("Laufendes Training: Zeitwahl und Tausch verlieren keine Eingaben", () => {
  const trimmed: Record<string, LoggedSet[]> = {};
  const start = fresh().sets;
  start.bench = start.bench.map((s, i) => ({ ...s, weight: 40 + i }));
  const short = reflowSets(
    start,
    [ex("back_squat", 2), ex("bench", 2)],
    (e) => e.sets,
    build,
    trimmed,
  );
  assert.deepEqual(Object.keys(short), ["back_squat", "bench"]);
  const full = reflowSets(
    short,
    day.exercises,
    (e) => e.sets,
    build,
    trimmed,
  );
  assert.deepEqual(
    full.bench.map((s) => s.weight),
    [40, 41, 42],
  );
  const done = tick(fresh(), "row_bb", 0).sets;
  assert.ok(
    reflowSets(done, [ex("back_squat")], (e) => e.sets, build, {}).row_bb,
    "Übung mit erledigtem Satz bleibt",
  );
});

test("Laufendes Training: beschädigte Zwischensicherung wird beiseitegelegt", async () => {
  assert.equal(parseDraft("{kaputt"), null);
  assert.equal(parseDraft("null"), null);
  assert.equal(parseDraft('{"id":"1","sets":{}}'), null);
  const disk = new Map([["w", "{kaputt"]]);
  const store = createDraftStore(
    {
      getItem: async (k) => disk.get(k) ?? null,
      setItem: async (k, v) => void disk.set(k, v),
      removeItem: async (k) => void disk.delete(k),
    },
    "w",
  );
  await store.load();
  assert.equal(store.get(), null);
  assert.equal(disk.get("w.broken"), "{kaputt");
});
