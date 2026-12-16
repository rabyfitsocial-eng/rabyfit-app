import { EXERCISES, type Equipment, type Exercise, type Pattern } from './exercises';
import type { Goal, Level, Plan, PlanDay, PlannedExercise, Profile } from './types';

/**
 * Regelbasierter Planer: wählt aus geprüften Bausteinen.
 * Die KI (Coach) erklärt und passt später an, rechnet aber nicht selbst die Progression.
 */

type Scheme = { sets: number; reps: number; restSec: number };

const SCHEMES: Record<Goal, Scheme> = {
  strength: { sets: 5, reps: 5, restSec: 150 },
  muscle: { sets: 4, reps: 10, restSec: 90 },
  fatloss: { sets: 3, reps: 12, restSec: 60 },
  fitness: { sets: 3, reps: 10, restSec: 75 },
  athletic: { sets: 4, reps: 6, restSec: 120 },
};

const LEVEL_SET_ADJUST: Record<Level, number> = { beginner: -1, intermediate: 0, advanced: 1 };

type Template = { focus: PlanDay['focus']; title: PlanDay['title']; patterns: Pattern[] };

const FULL_A: Template = { focus: 'full', title: { de: 'Ganzkörper A', en: 'Full body A' }, patterns: ['squat', 'push_h', 'pull_h', 'hinge', 'core'] };
const FULL_B: Template = { focus: 'full', title: { de: 'Ganzkörper B', en: 'Full body B' }, patterns: ['hinge', 'push_v', 'pull_v', 'lunge', 'core'] };
const FULL_C: Template = { focus: 'full', title: { de: 'Ganzkörper C', en: 'Full body C' }, patterns: ['lunge', 'push_h', 'pull_h', 'squat', 'arms'] };
const UPPER: Template = { focus: 'upper', title: { de: 'Oberkörper', en: 'Upper body' }, patterns: ['push_h', 'pull_h', 'push_v', 'pull_v', 'arms'] };
const LOWER: Template = { focus: 'lower', title: { de: 'Unterkörper', en: 'Lower body' }, patterns: ['squat', 'hinge', 'lunge', 'core'] };
const PUSH: Template = { focus: 'push', title: { de: 'Drücken', en: 'Push' }, patterns: ['push_h', 'push_v', 'push_h', 'arms'] };
const PULL: Template = { focus: 'pull', title: { de: 'Ziehen', en: 'Pull' }, patterns: ['pull_v', 'pull_h', 'hinge', 'arms'] };
const LEGS: Template = { focus: 'legs', title: { de: 'Beine', en: 'Legs' }, patterns: ['squat', 'lunge', 'hinge', 'core'] };

function athleticTemplate(sport: Profile['sport']): Template {
  if (sport === 'football') {
    return { focus: 'athletic', title: { de: 'Athletik: Football', en: 'Athletics: Football' }, patterns: ['speed', 'speed', 'power', 'power', 'core'] };
  }
  if (sport === 'combat') {
    return { focus: 'athletic', title: { de: 'Athletik: Kampfsport', en: 'Athletics: Combat' }, patterns: ['combat', 'power', 'conditioning', 'core', 'core'] };
  }
  return { focus: 'athletic', title: { de: 'Athletik & Kondition', en: 'Athletics & conditioning' }, patterns: ['power', 'power', 'conditioning', 'core'] };
}

function templatesFor(profile: Profile): Template[] {
  const d = Math.min(6, Math.max(2, profile.daysPerWeek));
  const wantsAthletic = profile.sport !== 'none' || profile.goal === 'athletic';
  const strengthDays = wantsAthletic && d >= 3 ? d - 1 : d;
  let base: Template[];
  if (strengthDays <= 3) base = [FULL_A, FULL_B, FULL_C].slice(0, strengthDays);
  else if (strengthDays === 4) base = [UPPER, LOWER, UPPER, LOWER];
  else if (strengthDays === 5) base = [PUSH, PULL, LEGS, UPPER, LOWER];
  else base = [PUSH, PULL, LEGS, PUSH, PULL, LEGS];
  if (wantsAthletic && d >= 3) base.push(athleticTemplate(profile.sport));
  return base;
}

function available(ex: Exercise, equipment: Equipment[]) {
  return ex.needs.length === 0 || ex.needs.some((n) => equipment.includes(n));
}

/** Bevorzugt Übungen mit dem „schwersten“ verfügbaren Equipment, dann Sportbezug. */
function rank(ex: Exercise, sport: Profile['sport']) {
  let score = 0;
  if (ex.needs.includes('barbell')) score += 4;
  if (ex.needs.includes('machines')) score += 3;
  if (ex.needs.includes('dumbbells') || ex.needs.includes('kettlebell')) score += 2;
  if (ex.needs.includes('pullupbar') || ex.needs.includes('medball')) score += 2;
  if (ex.sport && ex.sport === sport) score += 5;
  return score;
}

function pick(pattern: Pattern, profile: Profile, used: Set<string>, athleticDay: boolean): Exercise | undefined {
  const eq: Equipment[] = [...profile.equipment, 'bodyweight'];
  // Sportspezifische Übungen nur an Athletik-Tagen, damit Krafttage klassisch bleiben.
  const sportOk = (e: Exercise) => !e.sport || (athleticDay && e.sport === profile.sport);
  const candidates = EXERCISES.filter(
    (e) => e.pattern === pattern && available(e, eq) && !used.has(e.id) && sportOk(e),
  ).sort((a, b) => rank(b, profile.sport) - rank(a, profile.sport));
  return candidates[0];
}

export function generatePlan(profile: Profile): Plan {
  const scheme = SCHEMES[profile.goal];
  const setAdj = LEVEL_SET_ADJUST[profile.level];
  const days: PlanDay[] = templatesFor(profile).map((tpl, i) => {
    const used = new Set<string>();
    const exercises: PlannedExercise[] = [];
    for (const pattern of tpl.patterns) {
      const ex = pick(pattern, profile, used, tpl.focus === 'athletic');
      if (!ex) continue;
      used.add(ex.id);
      const isAthletic = tpl.focus === 'athletic';
      const timed = !!ex.timed;
      exercises.push({
        exerciseId: ex.id,
        sets: Math.max(2, (isAthletic ? 4 : scheme.sets) + setAdj),
        reps: timed ? (ex.pattern === 'combat' ? 180 : 40) : isAthletic ? (ex.pattern === 'speed' ? 4 : 5) : scheme.reps,
        restSec: isAthletic ? 90 : ex.pattern === 'core' || ex.pattern === 'arms' ? 60 : scheme.restSec,
      });
    }
    return { id: `d${i + 1}`, title: tpl.title, focus: tpl.focus, exercises };
  });
  return { createdAt: new Date().toISOString(), days };
}

/** Tagesziele Ernährung (Mifflin-St Jeor), grobe Schätzung, kein medizinischer Wert. */
export function nutritionTargets(p: Profile) {
  const s = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + s;
  const activity = 1.2 + Math.min(6, p.daysPerWeek) * 0.075;
  let kcal = bmr * activity;
  if (p.goal === 'fatloss') kcal -= 400;
  if (p.goal === 'muscle') kcal += 250;
  const protein = Math.round(p.weightKg * (p.goal === 'fatloss' ? 2.0 : 1.8));
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const waterMl = Math.round((p.weightKg * 35) / 250) * 250;
  return { kcal: Math.round(kcal / 10) * 10, protein, carbs, fat, waterMl };
}

/** Welcher Plantag ist heute dran? Verteilt die Einheiten gleichmäßig auf die Woche. */
export function todayPlanDay(plan: Plan, date = new Date()): PlanDay | null {
  const n = plan.days.length;
  const weekday = (date.getDay() + 6) % 7; // Mo = 0
  const slots = trainingWeekdays(n);
  const idx = slots.indexOf(weekday);
  return idx === -1 ? null : plan.days[idx] ?? null;
}

export function trainingWeekdays(n: number): number[] {
  const map: Record<number, number[]> = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 4, 5],
    6: [0, 1, 2, 3, 4, 5],
  };
  return map[Math.min(6, Math.max(2, n))];
}

/** Grobe Dauer einer Einheit in Minuten (Arbeit ca. 40 s pro Satz plus Pausen, plus Aufwärmen). */
export function estimateMinutes(day: PlanDay) {
  const sec = day.exercises.reduce((s, e) => s + e.sets * (40 + e.restSec), 0);
  return Math.round((sec / 60 + 8) / 5) * 5;
}
