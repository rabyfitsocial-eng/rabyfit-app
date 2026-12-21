import assert from "node:assert/strict";
import { test } from "node:test";

import {
  belongsToOther,
  mergeHealth,
  mergeLocal,
  pickNewer,
  toRemote,
  type SyncedData,
} from "../src/lib/sync";

const base = {
  logs: [],
  weights: [],
  checkins: [],
  levelTests: [],
  plan: null,
};

test("Sicherung: Gesundheitsangaben werden nie hochgeladen", () => {
  const profile = {
    goal: "fitness",
    health: {
      redFlags: ["chestPain"],
      conditions: [],
      injuries: [],
      consentAt: "x",
    },
  } as never;
  const remote = toRemote({ ...base, profile } as SyncedData);
  assert.ok(!("health" in (remote.profile as object)));
  assert.ok(JSON.stringify(remote).indexOf("chestPain") === -1);
  // und kommen beim Herunterladen vom Handy zurück
  const back = mergeHealth(remote, profile);
  assert.ok(JSON.stringify(back).includes("chestPain"));
});

test("Sicherung: neuerer Stand gewinnt", () => {
  assert.equal(
    pickNewer("2026-12-21T10:00:00Z", "2026-12-21T11:00:00Z"),
    "remote",
  );
  assert.equal(
    pickNewer("2026-12-21T12:00:00Z", "2026-12-21T11:00:00Z"),
    "local",
  );
  assert.equal(pickNewer(undefined, "2026-12-21T11:00:00Z"), "remote");
  assert.equal(pickNewer("2026-12-21T11:00:00Z", undefined), "local");
});

test("Sicherung: keine Rückschlüsse auf Gesundheit (Plan-Hinweise, ausgelassene Tests, Tagesform)", () => {
  const plan = {
    createdAt: "p1",
    days: [],
    suggestedWeekdays: [],
    hints: [{ de: "Knie-Übungen weggelassen", en: "knee" }],
  };
  const levelTests = [
    { date: "d1", results: [], skipped: ["squat"], level: "beginner" },
  ];
  const checkins = [{ date: "d1", form: 2, sleep: 1, muscles: 2, load: 3 }];
  const local = {
    ...base,
    profile: null,
    plan,
    levelTests,
    checkins,
  } as unknown as SyncedData;
  const remote = toRemote(local);
  const json = JSON.stringify(remote);
  assert.ok(!json.includes("Knie"));
  assert.deepEqual(remote.levelTests[0].skipped, []);
  assert.deepEqual(remote.checkins, []);
  // Beim Herunterladen kommt alles vom Handy zurück
  const back = mergeLocal(remote, local);
  assert.ok(JSON.stringify(back).includes("Knie"));
  assert.deepEqual(back.levelTests[0].skipped, ["squat"]);
  assert.equal(back.checkins.length, 1);
});

test("Sicherung: Daten einer anderen Person werden nicht in ein neues Konto geladen", () => {
  assert.equal(belongsToOther("user-a", "user-b"), true);
  assert.equal(belongsToOther("user-a", "user-a"), false);
  assert.equal(belongsToOther(undefined, "user-b"), false); // Daten ohne Konto gehören dem ersten Konto
});
