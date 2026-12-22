import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXERCISES, exerciseById, type Equipment } from '../src/lib/exercises';
import { allowedForHealth, BODY_REGIONS, CONDITIONS, planBlock, RED_FLAGS, suggestCheckup, type HealthCheck } from '../src/lib/health';
import { generatePlan, nextPlan, planFits, planFor, safePlan } from '../src/lib/planGenerator';
import { alternativesFor } from '../src/lib/training';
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

test('Gesundheit: Warnzeichen ohne ärztliche Klärung ergeben keinen Plan', () => {
  for (const f of RED_FLAGS) {
    const open = hc({ redFlags: [f] });
    assert.ok(suggestCheckup(open));
    assert.equal(planBlock(open), 'redFlag');
    assert.equal(planFor({ ...base, health: open }), null);
    // Das alte „Ich kläre das noch ab“ zählt nicht als Klärung
    assert.equal(planFor({ ...base, health: { ...open, acknowledged: true } as HealthCheck }), null);
    // Nach der Klärung: Plan, aber schonend
    const plan = planFor({ ...base, health: { ...open, clearedAt: base.consentAt } })!;
    assert.ok(plan.hints[0].de.includes('ärztlich geklärt'));
    for (const d of plan.days)
      for (const e of d.exercises) {
        const ex = exerciseById(e.exerciseId)!;
        assert.ok(!ex.heavyLoad && !['power', 'speed', 'conditioning', 'combat'].includes(ex.pattern), `${f}: ${ex.id}`);
      }
  }
  assert.ok(!suggestCheckup(hc({ conditions: ['asthma'] })));
});

test('Gesundheit: Schwangerschaft ergibt keinen automatischen Plan, auch nicht mit Freigabe', () => {
  const h = hc({ conditions: ['pregnancy'], redFlags: ['dizziness'], clearedAt: base.consentAt });
  assert.equal(planBlock(h), 'pregnancy');
  assert.equal(planFor({ ...base, health: h }), null);
});

test('Gesundheit: Löschen oder Überspringen hebt eine Sperre nicht auf', () => {
  const blocked = { ...base, health: hc({ redFlags: ['chestPain'] }) };
  assert.equal(nextPlan({ profile: blocked, plan: null }, base), null);
  assert.equal(nextPlan({ profile: base, plan: null }, base), null);
  assert.ok(nextPlan({ profile: base, plan: null }, { ...base, health: hc({}) }));
  assert.ok(nextPlan({ profile: null, plan: null }, base), 'neue Person ohne Angaben bekommt einen Plan');
});

test('Gesundheit: gespeicherter alter Plan wird beim Laden geprüft', () => {
  const old = generatePlan(base);
  assert.equal(safePlan(old, { ...base, health: hc({ redFlags: ['chestPain'] }) }), null);
  const knee = { ...base, health: hc({ injuries: [{ region: 'knee', kinds: ['pain'], status: 'recent' }] }) };
  assert.ok(planFits(safePlan(old, knee)!, knee));
  assert.equal(safePlan(old, base)!.createdAt, old.createdAt, 'passender Plan bleibt');
});

test('Gesundheit: 0 ausgeschlossene Übungen in allen Kombinationen aus Umständen, Warnzeichen und Regionen', () => {
  const subsets = <X,>(xs: readonly X[]): X[][] => xs.reduce<X[][]>((acc, x) => [...acc, ...acc.map((s) => [...s, x])], [[]]);
  const people: Profile[] = [
    base,
    { ...base, goal: 'strength', lifestyle: 'heavy', sportCategory: 'none', level: 'advanced', experience: 'long' },
    { ...base, goal: 'muscle', sportCategory: 'none', level: 'beginner', experience: 'new', location: 'home', equipment: [], daysPerWeek: 3, sessionMinutes: 30 },
  ];
  let checked = 0;
  for (const conditions of subsets(CONDITIONS))
    for (const flags of [[], ['chestPain'], [...RED_FLAGS]] as HealthCheck['redFlags'][])
      for (const regions of subsets(BODY_REGIONS))
        for (const p of people) {
          const health = hc({
            conditions,
            redFlags: flags,
            ...(flags.length ? { clearedAt: base.consentAt } : {}),
            injuries: regions.map((region) => ({ region, kinds: ['injury'], status: 'recent' })),
          });
          const person = { ...p, health };
          const plan = planFor(person);
          checked++;
          if (conditions.includes('pregnancy')) {
            assert.equal(plan, null);
            continue;
          }
          assert.ok(plan && plan.days.length > 0);
          for (const d of plan.days)
            for (const e of [...d.exercises, ...d.cooldown])
              assert.ok(allowedForHealth(exerciseById(e.exerciseId)!, health), `${e.exerciseId} bei ${JSON.stringify(health)}`);
          assert.ok(planFits(plan, person), 'eigener Plan muss immer passen');
        }
  assert.ok(checked > 20000);
});

test('Einsteiger: keine Langhantel im Plan und bei Alternativen, egal welches Ziel', () => {
  const onlyBarbell = (id: string) => {
    const n = exerciseById(id)!.needs;
    return n.length > 0 && n.every((x) => x === 'barbell');
  };
  for (const goal of ['strength', 'muscle', 'fatloss', 'fitness', 'athletic'] as const)
    for (const daysPerWeek of [1, 2, 3, 4, 5, 6])
      for (const who of [{ level: 'beginner', experience: 'new' }, { level: 'intermediate', experience: 'new' }, { level: 'beginner', experience: 'mid' }] as const) {
        const p: Profile = { ...base, sportCategory: 'none', goal, daysPerWeek, ...who };
        for (const id of planIds(p)) {
          assert.ok(!onlyBarbell(id), `${goal}: ${id}`);
          assert.ok(!alternativesFor(id, p).some((a) => onlyBarbell(a.id)));
        }
      }
  assert.ok(planIds({ ...base, goal: 'strength', sportCategory: 'none', level: 'advanced', experience: 'long' }).some(onlyBarbell), 'Erfahrene behalten die Langhantel');
});

test('Gesundheit: alle genannten Übungs-IDs existieren', async () => {
  const src = (await import('node:fs')).readFileSync('src/lib/health.ts', 'utf8');
  const block = src.slice(src.indexOf('REGION_LOAD'), src.indexOf('IMPACT'));
  const ids = [...block.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]).filter((x) => !['neck', 'shoulder', 'elbow_wrist', 'back', 'hip', 'knee', 'ankle_foot'].includes(x));
  const patterns = new Set(EXERCISES.map((e) => e.pattern));
  for (const id of ids) assert.ok(exerciseById(id) || patterns.has(id as never), `unbekannt: ${id}`);
});
