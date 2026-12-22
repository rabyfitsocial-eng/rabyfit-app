import assert from "node:assert/strict";
import { test } from "node:test";

import {
  belongsToOther,
  mergeHealth,
  mergeLocal,
  nextStamp,
  pickNewer,
  reconcile,
  toRemote,
  type SyncedData,
} from "../src/lib/sync";
import type { HealthCheck } from "../src/lib/health";
import { generatePlan } from "../src/lib/planGenerator";
import type { Profile, WorkoutLog } from "../src/lib/types";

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

// ---------- Zusammenführen ----------
const profile = {
  goal: "muscle", lifestyle: "standing", sportCategory: "none", experience: "mid", level: "intermediate",
  daysPerWeek: 3, sessionMinutes: 45, location: "gym", equipment: ["dumbbells", "barbell", "machines"],
  ageGroup: "30-39", sex: "male", consentAt: "2026-12-01T00:00:00.000Z",
} as Profile;
const wlog = (id: string, weight = 50): WorkoutLog => ({
  id, dayId: "d1", date: `2026-12-${id.padStart(2, "0")}T10:00:00.000Z`, durationMin: 30,
  exercises: [{ exerciseId: "back_squat", sets: [{ reps: 5, weight, done: true }] }],
});
const data = (p: Partial<SyncedData>): SyncedData => ({ ...base, profile, plan: generatePlan(profile), ...p });

test("Zusammenführen: neues Handy mit frischem Fragebogen überschreibt die Sicherung nicht", () => {
  const remote = { data: toRemote(data({ logs: [wlog("3"), wlog("2"), wlog("1")] })), at: "2026-12-10T00:00:00.000Z" };
  const fresh = { ...profile, goal: "fitness" } as Profile;
  const local = data({ profile: fresh, plan: generatePlan(fresh), logs: [wlog("20")] });
  const r = reconcile(local, "2026-12-20T00:00:00.000Z", remote, false);
  assert.deepEqual(r.data.logs.map((l) => l.id), ["20", "3", "2", "1"]);
  assert.equal(r.data.profile!.goal, "muscle", "Profil aus der Sicherung gilt");
  assert.equal(r.at, "2026-12-20T00:00:00.000Z");
  // Leeres Handy
  const empty = reconcile({ ...base, profile: null } as SyncedData, undefined, remote, false);
  assert.equal(empty.data.logs.length, 3);
  assert.equal(empty.at, remote.at);
});

test("Zusammenführen: zwei Handys, beide offline trainiert, nichts geht verloren", () => {
  for (const [a, b] of [["2026-12-12T00:00:00.000Z", "2026-12-11T00:00:00.000Z"], ["2026-12-11T00:00:00.000Z", "2026-12-12T00:00:00.000Z"]]) {
    const r = reconcile(
      data({ logs: [wlog("5"), wlog("1")], weights: [{ date: "2026-12-05", kg: 80 }] }), a,
      { data: data({ logs: [wlog("4"), wlog("1")], weights: [{ date: "2026-12-04", kg: 81 }] }), at: b }, true,
    );
    assert.deepEqual(r.data.logs.map((l) => l.id), ["5", "4", "1"]);
    assert.deepEqual(r.data.weights.map((w) => w.kg), [81, 80]);
    // Ein zweiter Abgleich ändert nichts mehr
    const again = reconcile(r.data, r.at, { data: toRemote(r.data), at: r.at }, true);
    assert.deepEqual(again.data, r.data);
    assert.equal(again.at, r.at);
  }
});

test("Zusammenführen: Plan aus der Sicherung wird gegen den Gesundheits-Check auf dem Handy geprüft", () => {
  const health = { redFlags: ["chestPain"], conditions: [], injuries: [], consentAt: "x" } as unknown as HealthCheck;
  const r = reconcile(
    data({ profile: { ...profile, health }, plan: null }), "2026-12-01T00:00:00.000Z",
    { data: data({}), at: "2026-12-02T00:00:00.000Z" }, true,
  );
  assert.deepEqual(r.data.profile!.health, health);
  assert.equal(r.data.plan, null);
});

test("Zusammenführen: unvollständige alte Sicherung führt nicht zum Absturz", () => {
  const r = reconcile(data({ logs: [wlog("1")] }), undefined, { data: {} as SyncedData, at: "2026-12-02T00:00:00.000Z" }, false);
  assert.equal(r.data.logs.length, 1);
  assert.ok(r.data.profile);
});

test("Zeitstempel laufen immer vorwärts, auch wenn die Uhr nachgeht", () => {
  const t1 = nextStamp("2030-01-01T00:00:00.000Z", 0);
  assert.ok(t1 > "2030-01-01T00:00:00.000Z");
});

test("Sicherung: Daten einer anderen Person werden nicht in ein neues Konto geladen", () => {
  assert.equal(belongsToOther("user-a", "user-b"), true);
  assert.equal(belongsToOther("user-a", "user-a"), false);
  assert.equal(belongsToOther(undefined, "user-b"), false); // Daten ohne Konto gehören dem ersten Konto
});
