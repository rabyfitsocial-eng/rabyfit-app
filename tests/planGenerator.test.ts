/**
 * Stresstest für den Trainingsplaner: alle sinnvollen Kombinationen aus dem Onboarding.
 * Start: npm test
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { exerciseById, type Equipment } from '../src/lib/exercises';
import { generatePlan } from '../src/lib/planGenerator';
import type { Experience, Goal, Level, Lifestyle, Location, Profile, SessionMinutes, SportCategory, SportDetail } from '../src/lib/types';

const goals: Goal[] = ['muscle', 'fatloss', 'strength', 'fitness', 'athletic'];
const lifestyles: Lifestyle[] = ['sitting', 'standing', 'heavy', 'shift'];
const sports: [SportCategory, SportDetail?][] = [['none'], ['team', 'football'], ['team', 'soccer'], ['combat', 'boxing'], ['combat', 'bjj'], ['individual', 'running'], ['individual', 'golf']];
const experiences: [Experience, Level][] = [['new', 'beginner'], ['mid', 'intermediate'], ['long', 'advanced']];
const minutes: SessionMinutes[] = [15, 30, 45, 60];
const places: [Location, Equipment[]][] = [
  ['gym', ['barbell', 'dumbbells', 'machines', 'pullupbar']],
  ['home', []],
  ['home', ['dumbbells']],
  ['home', ['bands']],
  ['outdoor', []],
];

test('Planer: jede Kombination ergibt einen gültigen Plan', () => {
  let count = 0;
  for (const goal of goals)
    for (const lifestyle of lifestyles)
      for (const [sportCategory, sportDetail] of sports)
        for (const [experience, level] of experiences)
          for (let daysPerWeek = 1; daysPerWeek <= 6; daysPerWeek++)
            for (const sessionMinutes of minutes)
              for (const [location, equipment] of places)
                for (const clubSessions of [0, 2, 3] as const) {
                  const profile: Profile = {
                    goal, lifestyle, sportCategory, sportDetail, clubSessions, experience, level,
                    daysPerWeek, sessionMinutes, location, equipment,
                    ageGroup: '30-39', sex: 'unspecified', consentAt: '2026-01-01T00:00:00Z',
                  };
                  const where = JSON.stringify(profile);
                  const plan = generatePlan(profile);
                  count++;
                  assert.equal(plan.days.length, daysPerWeek, `Anzahl Einheiten: ${where}`);
                  for (const day of plan.days) {
                    assert.ok(day.exercises.length > 0, `leere Einheit: ${where}`);
                    assert.ok(day.minutes <= sessionMinutes, `zu lang (${day.minutes} Min.): ${where}`);
                    const ids = day.exercises.map((e) => e.exerciseId);
                    assert.equal(new Set(ids).size, ids.length, `Übung doppelt: ${where}`);
                    for (const e of [...day.exercises, ...day.cooldown]) {
                      const ex = exerciseById(e.exerciseId);
                      if (!ex) assert.fail(`unbekannte Übung ${e.exerciseId}`);
                      if (day.exercises.includes(e) && ex.needs.length)
                        assert.ok(ex.needs.some((n) => equipment.includes(n)), `Gerät fehlt für ${ex.id}: ${where}`);
                    }
                  }
                }
  assert.equal(count, 151200);
});
