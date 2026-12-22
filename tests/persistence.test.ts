import assert from "node:assert/strict";
import { test } from "node:test";

import type { HealthCheck } from "../src/lib/health";
import { createStateStore, type KV } from "../src/lib/persistence";
import type { Plan, Profile, WorkoutLog } from "../src/lib/types";

type S = { profile: Profile | null; plan: Plan | null; logs: WorkoutLog[] };

function memory(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init));
  const fail = { get: 0, set: 0 };
  const kv: KV = {
    getItem: async (k) => {
      if (fail.get > 0) {
        fail.get--;
        throw new Error("read");
      }
      return map.get(k) ?? null;
    },
    setItem: async (k, v) => {
      if (fail.set > 0) {
        fail.set--;
        throw new Error("write");
      }
      map.set(k, v);
    },
    removeItem: async (k) => {
      map.delete(k);
    },
  };
  return { map, kv, fail };
}

const health = {
  redFlags: ["chestPain"],
  conditions: ["diabetes"],
  injuries: [],
  consentAt: "x",
} as unknown as HealthCheck;
const profile = { goal: "fitness", lifestyle: "sitting", health } as Profile;
const plan = {
  createdAt: "p",
  days: [],
  suggestedWeekdays: [],
  hints: [{ de: "Knie geschont", en: "knee" }],
} as Plan;
const log = (id: string): WorkoutLog => ({
  id,
  dayId: "d1",
  date: id,
  durationMin: 1,
  exercises: [],
});
const state = (n = 1): S => ({
  profile,
  plan,
  logs: Array.from({ length: n }, (_, i) => log(String(i))),
});
const make = (
  kv: KV,
  secure: KV | null = null,
) => createStateStore<S>({ key: "k", kv, secure, retryWaitMs: 0 });

test("Speicher: Gesundheitsangaben liegen nur im verschlüsselten Speicher", async () => {
  const a = memory();
  const s = memory();
  const store = make(a.kv, s.kv);
  await store.save(state());
  await store.backup(state());
  const plain = [...a.map.values()].join();
  assert.ok(!plain.includes("chestPain") && !plain.includes("diabetes"));
  assert.ok(!plain.includes("Knie"), "Plan-Hinweise verraten Verletzungen");
  assert.ok([...s.map.values()].join().includes("chestPain"));
  // Neustart: alles wieder da
  const r = await make(a.kv, s.kv).load();
  assert.ok(r.status === "ok");
  assert.deepEqual(r.data.profile, profile);
  assert.equal(r.healthMissing, false);
  // Angaben gelöscht: auch verschlüsselt weg
  const { health: _h, ...rest } = profile;
  await store.save({ ...state(), profile: rest as Profile });
  assert.equal(s.map.size, 0);
});

test("Speicher: alter Stand mit unverschlüsselten Angaben wird beim nächsten Speichern umgezogen", async () => {
  const a = memory({ k: JSON.stringify(state()) });
  const s = memory();
  const store = make(a.kv, s.kv);
  const r = await store.load();
  assert.ok(r.status === "ok" && r.data.profile?.health);
  await store.save(r.data as S);
  assert.ok(!a.map.get("k")!.includes("chestPain"));
  assert.equal(s.map.size, 1);
});

test("Speicher: Lesefehler löscht nichts und wird gemeldet", async () => {
  const a = memory({ k: JSON.stringify(state(5)) });
  const before = a.map.get("k");
  a.fail.get = 99;
  await assert.rejects(make(a.kv).load());
  assert.equal(a.map.get("k"), before);
  // Kurze Störung: zweiter Versuch klappt
  a.fail.get = 2;
  const r = await make(a.kv).load();
  assert.ok(r.status === "ok" && r.data.logs?.length === 5);
});

test("Speicher: verschlüsselter Speicher gesperrt heißt nicht „keine Angaben“", async () => {
  const a = memory();
  const s = memory();
  await make(a.kv, s.kv).save(state());
  s.fail.get = 99;
  await assert.rejects(make(a.kv, s.kv).load());
  s.fail.get = 0;
  s.map.clear();
  const r = await make(a.kv, s.kv).load();
  assert.ok(r.status === "ok" && r.healthMissing);
});

test("Speicher: beschädigter Stand wird aus der Kopie wiederhergestellt und aufgehoben", async () => {
  const a = memory();
  const store = make(a.kv);
  await store.save(state(3));
  await store.backup(state(3));
  for (const broken of ['{"profile":{"go', "", "null", "[]", '{"logs":5}']) {
    a.map.set("k", broken);
    const r = await make(a.kv).load();
    assert.ok(r.status === "ok" && r.recovered, broken);
    assert.equal(r.data.logs?.length, 3);
    assert.equal(a.map.get("k.broken"), broken);
  }
  a.map.delete("k.backup");
  a.map.set("k", "{kaputt");
  assert.equal((await make(a.kv).load()).status, "broken");
  assert.equal(a.map.get("k.broken"), "{kaputt");
});

test("Speicher: ein leerer Stand ersetzt keine gute Kopie", async () => {
  const a = memory();
  const store = make(a.kv);
  await store.backup(state(3));
  const before = a.map.get("k.backup");
  await store.backup({ profile: null, plan: null, logs: [] });
  assert.equal(a.map.get("k.backup"), before);
});

test("Speicher: schnelle Änderungen, der neueste Stand gewinnt", async () => {
  const a = memory();
  const store = make(a.kv);
  await Promise.all(Array.from({ length: 30 }, (_, i) => store.save(state(i))));
  assert.equal(JSON.parse(a.map.get("k")!).logs.length, 29);
  // Schreibfehler wird gemeldet, danach geht es weiter
  a.fail.set = 1;
  await assert.rejects(store.save(state(40)));
  await store.save(state(41));
  assert.equal(JSON.parse(a.map.get("k")!).logs.length, 41);
});

test("Speicher: Löschen entfernt auch Kopien und verschlüsselte Angaben", async () => {
  const a = memory({ "k.broken": "x" });
  const s = memory();
  const store = make(a.kv, s.kv);
  await store.save(state());
  await store.backup(state());
  await store.wipe();
  assert.equal(a.map.size + s.map.size, 0);
  assert.equal((await make(a.kv, s.kv).load()).status, "empty");
});

test("Speicher: Neuinstallation räumt alte Angaben aus dem iPhone-Schlüsselbund", async () => {
  const s = memory({ "k.health": JSON.stringify(health) });
  assert.equal((await make(memory().kv, s.kv).load()).status, "empty");
  assert.equal(s.map.size, 0);
});
