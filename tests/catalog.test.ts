import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CATALOG, catalogById, filterExercises, sortExercises } from '../src/lib/catalog';
import { EXERCISES } from '../src/lib/exercises';
import { MUSCLE_GROUPS, muscleById } from '../src/lib/muscles';

test('Katalog: jede Übung ist vollständig und gültig', () => {
  assert.equal(CATALOG.length, EXERCISES.length);
  for (const e of CATALOG) {
    assert.ok(e.primaryMuscles.length > 0, `kein Hauptmuskel: ${e.id}`);
    for (const m of [...e.primaryMuscles, ...e.secondaryMuscles]) assert.ok(muscleById(m), `unbekannter Muskel ${m} bei ${e.id}`);
    assert.ok(!e.secondaryMuscles.some((m) => e.primaryMuscles.includes(m)), `Muskel doppelt: ${e.id}`);
    assert.ok(e.texts.de?.name && e.texts.en?.name, `Name fehlt: ${e.id}`);
    assert.ok(e.goals.length && e.locations.length, `Ziel/Ort fehlt: ${e.id}`);
    for (const a of e.alternatives) {
      assert.notEqual(a, e.id);
      assert.ok(catalogById(a), `Alternative fehlt: ${a}`);
    }
  }
});

test('Katalog: jede Muskelgruppe der Karte hat mindestens eine Übung', () => {
  for (const m of MUSCLE_GROUPS) {
    const hits = filterExercises(CATALOG, { muscles: [m.id] }, 'de');
    assert.ok(hits.length > 0, `keine Übung für ${m.id}`);
  }
});

test('Filter: Suche, Kombination und Sortierung', () => {
  assert.ok(filterExercises(CATALOG, { query: 'kniebeuge' }, 'de').some((e) => e.id === 'bw_squat'));
  assert.ok(filterExercises(CATALOG, { query: 'squat' }, 'de').some((e) => e.id === 'bw_squat'), 'englischer Name findet auch auf Deutsch');
  assert.ok(filterExercises(CATALOG, { query: 'russisch' }, 'de').length === 0);
  const home = filterExercises(CATALOG, { equipment: ['none'], locations: ['home'] }, 'de');
  assert.ok(home.length > 0 && home.every((e) => e.equipment.length === 0 && e.locations.includes('home')));
  const chestBeginner = filterExercises(CATALOG, { muscles: ['pectorals'], levels: ['beginner'] }, 'de');
  assert.ok(chestBeginner.some((e) => e.id === 'pushup'));
  assert.ok(chestBeginner.every((e) => e.level === 'beginner'));
  const sorted = sortExercises(filterExercises(CATALOG, { muscles: ['triceps'] }, 'de'), 'de', ['triceps']);
  assert.ok(sorted[0].primaryMuscles.includes('triceps'), 'Hauptmuskel-Treffer zuerst');
  assert.equal(filterExercises(CATALOG, {}, 'de').length, CATALOG.length);
});

test('Körperkarte: jede Fläche hat eine gültige Muskel-Kennung mit Übungen', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(require.resolve('../../src/components/BodyMap.tsx'), 'utf8');
  const ids = [...src.matchAll(/karte\/(?:front|back)-([a-z_]+)\.webp/g)].map((m) => m[1]).filter((id) => id !== 'ruhig');
  assert.ok(ids.length >= 15, `zu wenige Flächen: ${ids.length}`);
  for (const id of ids) {
    assert.ok(muscleById(id), `unbekannte Kennung ${id}`);
    assert.ok(filterExercises(CATALOG, { muscles: [id] }, 'de').length > 0, `keine Übung für ${id}`);
  }
});

test('Bewegungsablauf: jede Übung hat eine Animation mit gültigen Punkten', async () => {
  const { EXERCISES } = await import('../src/lib/exercises');
  const { moveFor, poseAt, joints } = await import('../src/lib/moves');
  for (const e of EXERCISES) {
    const m = moveFor(e.id);
    assert.ok(m, `keine Animation für ${e.id}`);
    for (let ms = 0; ms < m!.cycleMs; ms += m!.cycleMs / 8) {
      const j = joints(poseAt(m!, ms));
      for (const [k, p] of Object.entries(j)) {
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${e.id} ${k} ungültig`);
        assert.ok(p.x > -20 && p.x < 220 && p.y > -10 && p.y < 215, `${e.id} ${k} außerhalb des Bildes (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`);
      }
    }
  }
});
