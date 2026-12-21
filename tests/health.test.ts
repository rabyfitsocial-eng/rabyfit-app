import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXERCISES, exerciseById, type Equipment } from '../src/lib/exercises';
import { allowedForHealth, BODY_REGIONS, suggestCheckup, type HealthCheck } from '../src/lib/health';
import { generatePlan } from '../src/lib/planGenerator';
import type { Profile } from '../src/lib/types';

const base: Profile = {
  goal: 'athletic',
  lifestyle: 'sitting',
  sportCategory: 'team',
  sportDetail: 'football',
  experience: 'mid',
  level: 'intermediate',
  daysPerWeek: 4,
  sessionMinutes: 60,
  location: 'gym',
  equipment: ['dumbbells', 'barbell', 'machines', 'pullupbar', 'medball', 'kettlebell', 'bands'] as Equipment[],
  ageGroup: '30-39',
  sex: 'male',
  consentAt: '2026-12-21T00:00:00.000Z',
};
const hc = (p: Partial<HealthCheck>): HealthCheck => ({ redFlags: [], conditions: [], injuries: [], consentAt: base.consentAt, ...p });
const planIds = (p: Profile) => generatePlan(p).days.flatMap((d) => [...d.exercises, ...d.cooldown].map((e) => e.exerciseId));

test('Gesundheit: ohne Angaben ändert sich nichts', () => {
  assert.deepEqual(planIds(base), planIds({ ...base, health: hc({}) }));
});

test('Gesundheit: frische Knieverletzung lässt Sprünge, Sprints und Ausfallschritte weg', () => {
  const ids = planIds({ ...base, health: hc({ injuries: [{ region: 'knee', kinds: ['surgery'], status: 'recent' }] }) });
  for (const id of ids) {
    const p = exerciseById(id)!.pattern;
    assert.ok(!['squat', 'power', 'speed', 'lunge', 'conditioning'].includes(p), `${id} sollte bei frischer Knieverletzung fehlen`);
  }
  assert.ok(generatePlan({ ...base, health: hc({ injuries: [{ region: 'knee', kinds: ['surgery'], status: 'recent' }] }) }).hints.some((h) => h.de.includes('Knie')));
});

test('Gesundheit: alte, beschwerdefreie Verletzung ändert den Plan nicht', () => {
  assert.deepEqual(planIds(base), planIds({ ...base, health: hc({ injuries: [{ region: 'knee', kinds: ['fracture'], status: 'old' }] }) }));
});

test('Gesundheit: jede frische Region ergibt trotzdem einen vollständigen Plan', () => {
  for (const r of BODY_REGIONS) {
    const plan = generatePlan({ ...base, health: hc({ injuries: [{ region: r, kinds: ['injury'], status: 'recent' }] }) });
    for (const d of plan.days) assert.ok(d.exercises.length >= 3, `${r}: Einheit ${d.id} hat nur ${d.exercises.length} Übungen`);
  }
});

test('Gesundheit: Schwangerschaft und Osteoporose ohne Sprünge und schwere Lasten', () => {
  for (const c of ['pregnancy', 'osteoporosis'] as const) {
    const h = hc({ conditions: [c] });
    for (const id of planIds({ ...base, health: h })) {
      const e = exerciseById(id)!;
      assert.ok(allowedForHealth(e, h) && !e.heavyLoad && e.pattern !== 'power', `${c}: ${id}`);
    }
  }
});

test('Gesundheit: Warnzeichen führen zum Hinweis auf ärztliche Abklärung', () => {
  const h = hc({ redFlags: ['chestPain'], acknowledged: true });
  assert.ok(suggestCheckup(h));
  assert.ok(!suggestCheckup(hc({ conditions: ['asthma'] })));
  assert.ok(generatePlan({ ...base, health: h }).hints[0].de.includes('ärztlich'));
});

test('Gesundheit: alle genannten Übungs-IDs existieren', async () => {
  const src = (await import('node:fs')).readFileSync('src/lib/health.ts', 'utf8');
  const block = src.slice(src.indexOf('REGION_LOAD'), src.indexOf('IMPACT'));
  const ids = [...block.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]).filter((x) => !['neck', 'shoulder', 'elbow_wrist', 'back', 'hip', 'knee', 'ankle_foot'].includes(x));
  const patterns = new Set(EXERCISES.map((e) => e.pattern));
  for (const id of ids) assert.ok(exerciseById(id) || patterns.has(id as never), `unbekannt: ${id}`);
});
