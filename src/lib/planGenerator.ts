import { EXERCISES, LEG_PATTERNS, exerciseById, type Equipment, type Exercise, type Pattern } from './exercises';
import type { Goal, Level, Lifestyle, Plan, PlanDay, PlannedExercise, Profile, SessionMinutes, WorkoutLog } from './types';
import { allowedForHealth, planBlock, recentRegions, suggestCheckup, type BodyRegion } from './health';

/**
 * Regelbasierter Planer (ohne KI). Die Regeln sind von Ramy als Trainer freigegeben
 * (Dokument „RABYFIT Fragen, Plan-Regeln und Übungen“, 17.12.2026).
 *
 * Reihenfolge der Regeln:
 * 1. Tage bestimmen die Aufteilung, Sport/Athletik-Ziel ergibt einen Athletik-Tag.
 * 2. Zeit bestimmt Anzahl Übungen, Ziel bestimmt Sätze, Wiederholungen und Pausen.
 * 3. Alltag und Vereinstraining passen Übungsauswahl und Umfang an.
 * 4. Zum Schluss wird gekürzt, bis die Einheit in die gewählte Zeit passt.
 */

type Scheme = { sets: number; reps: number; restSec: number };
type Text = { de: string; en: string };

const SCHEMES: Record<Goal, Scheme> = {
  strength: { sets: 4, reps: 5, restSec: 150 },
  muscle: { sets: 3, reps: 10, restSec: 90 },
  fatloss: { sets: 3, reps: 12, restSec: 50 },
  fitness: { sets: 3, reps: 10, restSec: 70 },
  athletic: { sets: 3, reps: 6, restSec: 120 },
};

/** 15 Minuten: Zirkel mit kurzen Pausen */
const SHORT_SCHEMES: Record<Goal, Scheme> = {
  strength: { sets: 2, reps: 6, restSec: 90 },
  muscle: { sets: 2, reps: 10, restSec: 45 },
  fatloss: { sets: 2, reps: 12, restSec: 30 },
  fitness: { sets: 2, reps: 10, restSec: 30 },
  athletic: { sets: 2, reps: 5, restSec: 60 },
};

const TIME: Record<SessionMinutes, { warmup: number; count: number; cooldown: number; maxSets: number }> = {
  15: { warmup: 2, count: 3, cooldown: 1, maxSets: 2 },
  30: { warmup: 4, count: 4, cooldown: 2, maxSets: 3 },
  45: { warmup: 5, count: 5, cooldown: 3, maxSets: 3 },
  60: { warmup: 6, count: 6, cooldown: 4, maxSets: 4 },
};

const LEVEL_SET_ADJUST: Record<Level, number> = { beginner: -1, intermediate: 0, advanced: 1 };
const MIN_SETS = 2;
/** Arbeitszeit pro Satz in Sekunden (ohne Pause) */
const WORK_SEC = 40;

type Slot = { pattern: Pattern; prefer?: string[] };
type Template = { focus: PlanDay['focus']; title: Text; slots: Slot[] };

const s = (...patterns: Pattern[]): Slot[] => patterns.map((pattern) => ({ pattern }));

const FULL_A: Template = { focus: 'full', title: { de: 'Ganzkörper A', en: 'Full body A' }, slots: s('squat', 'push_h', 'pull_h', 'hinge', 'core', 'arms') };
const FULL_B: Template = { focus: 'full', title: { de: 'Ganzkörper B', en: 'Full body B' }, slots: s('hinge', 'push_v', 'pull_v', 'lunge', 'core', 'arms') };
const FULL_C: Template = { focus: 'full', title: { de: 'Ganzkörper C', en: 'Full body C' }, slots: s('lunge', 'push_h', 'pull_h', 'squat', 'core', 'arms') };
const UPPER: Template = { focus: 'upper', title: { de: 'Oberkörper', en: 'Upper body' }, slots: s('push_h', 'pull_h', 'push_v', 'pull_v', 'arms', 'core') };
const LOWER: Template = { focus: 'lower', title: { de: 'Unterkörper', en: 'Lower body' }, slots: s('squat', 'hinge', 'lunge', 'core', 'hinge', 'core') };
const PUSH: Template = { focus: 'push', title: { de: 'Drücken', en: 'Push' }, slots: s('push_h', 'push_v', 'push_h', 'arms', 'core', 'push_v') };
const PULL: Template = { focus: 'pull', title: { de: 'Ziehen', en: 'Pull' }, slots: s('pull_v', 'pull_h', 'hinge', 'arms', 'core', 'pull_h') };
const LEGS: Template = { focus: 'legs', title: { de: 'Beine', en: 'Legs' }, slots: s('squat', 'lunge', 'hinge', 'core', 'squat', 'core') };

/** Athletik-Programme. Ein Slot mit `prefer` nimmt die erste verfügbare Übung, sonst eine passende Übung des Musters. */
type Program = 'football' | 'combat' | 'grappling' | 'team' | 'rotation' | 'legs' | 'pull' | 'general';

const LATER: Text = { de: 'Eigene Einheiten für deinen Sport kommen später.', en: 'Sessions for your specific sport are coming later.' };
const INDIVIDUAL: Text = { de: 'Athletik für Einzelsport', en: 'Athletics for individual sports' };

const PROGRAMS: Record<Program, { title: Text; note?: Text; slots: Slot[] }> = {
  football: {
    title: { de: 'Athletik für American Football', en: 'Athletics for American football' },
    slots: [
      { pattern: 'speed', prefer: ['sprint_10'] },
      { pattern: 'speed', prefer: ['pro_agility'] },
      { pattern: 'speed', prefer: ['three_point_start'] },
      { pattern: 'power', prefer: ['mb_chest_throw', 'broad_jump'] },
      { pattern: 'core', prefer: ['neck_iso'] },
    ],
  },
  combat: {
    title: { de: 'Athletik für Kampfsport', en: 'Athletics for combat sports' },
    slots: [
      { pattern: 'combat', prefer: ['shadow_rounds'] },
      { pattern: 'power', prefer: ['mb_rot_throw', 'broad_jump'] },
      { pattern: 'conditioning', prefer: ['sprawl_iv'] },
      { pattern: 'core', prefer: ['russian_twist'] },
      { pattern: 'core', prefer: ['neck_iso'] },
    ],
  },
  grappling: {
    title: { de: 'Athletik für Kampfsport', en: 'Athletics for combat sports' },
    slots: [
      { pattern: 'conditioning', prefer: ['sprawl_iv'] },
      { pattern: 'power', prefer: ['mb_rot_throw', 'broad_jump'] },
      { pattern: 'conditioning', prefer: ['burpee_iv'] },
      { pattern: 'core', prefer: ['russian_twist'] },
      { pattern: 'core', prefer: ['neck_iso'] },
    ],
  },
  team: {
    title: { de: 'Athletik für Teamsport', en: 'Athletics for team sports' },
    note: LATER,
    slots: [
      { pattern: 'speed', prefer: ['sprint_10'] },
      { pattern: 'speed', prefer: ['pro_agility'] },
      { pattern: 'power', prefer: ['broad_jump'] },
      { pattern: 'lunge', prefer: ['split_squat'] },
      { pattern: 'core', prefer: ['plank'] },
    ],
  },
  rotation: {
    title: INDIVIDUAL,
    note: LATER,
    slots: [
      { pattern: 'power', prefer: ['mb_rot_throw'] },
      { pattern: 'core', prefer: ['pallof', 'side_plank'] },
      { pattern: 'lunge', prefer: ['walking_lunge'] },
      { pattern: 'pull_h' },
      { pattern: 'core', prefer: ['side_plank', 'plank'] },
    ],
  },
  legs: {
    title: INDIVIDUAL,
    note: LATER,
    slots: [
      { pattern: 'lunge', prefer: ['split_squat'] },
      { pattern: 'calf', prefer: ['calf_raise'] },
      { pattern: 'hinge', prefer: ['glute_bridge_single'] },
      { pattern: 'core', prefer: ['plank'] },
      { pattern: 'core', prefer: ['side_plank'] },
    ],
  },
  pull: {
    title: INDIVIDUAL,
    note: LATER,
    slots: [
      { pattern: 'pull_v', prefer: ['pullup', 'lat_pulldown'] },
      { pattern: 'pull_h', prefer: ['face_pull'] },
      { pattern: 'core', prefer: ['plank'] },
      { pattern: 'power', prefer: ['broad_jump'] },
      { pattern: 'core', prefer: ['bird_dog'] },
    ],
  },
  general: {
    title: { de: 'Athletik und Kondition', en: 'Athletics and conditioning' },
    slots: [
      { pattern: 'power', prefer: ['broad_jump'] },
      { pattern: 'power', prefer: ['box_jump'] },
      { pattern: 'power', prefer: ['mb_slam', 'burpee_iv'] },
      { pattern: 'conditioning', prefer: ['burpee_iv'] },
      { pattern: 'core', prefer: ['plank'] },
    ],
  },
};

/** Welches Athletik-Programm passt zur Sportart? Ohne eigene Einheit: Programm der Kategorie. */
export function athleticProgram(p: Profile): Program | null {
  switch (p.sportCategory) {
    case 'team':
      return p.sportDetail === 'football' ? 'football' : 'team';
    case 'combat':
      return p.sportDetail === 'bjj' || p.sportDetail === 'wrestling' ? 'grappling' : 'combat';
    case 'individual':
      if (p.sportDetail === 'golf' || p.sportDetail === 'tennis') return 'rotation';
      if (p.sportDetail === 'running') return 'legs';
      if (p.sportDetail === 'swimming' || p.sportDetail === 'other_individual') return 'pull';
      return 'general';
    default:
      return p.goal === 'athletic' ? 'general' : null;
  }
}

/** Grobe Sportart für Tipps und den späteren Coach */
export function sportKind(p: Profile): 'football' | 'combat' | 'other' | 'none' {
  if (p.sportCategory === 'none') return 'none';
  if (p.sportDetail === 'football') return 'football';
  if (p.sportCategory === 'combat') return 'combat';
  return 'other';
}

function strengthTemplates(days: number): Template[] {
  if (days <= 1) return [FULL_A];
  if (days <= 3) return [FULL_A, FULL_B, FULL_C].slice(0, days);
  if (days === 4) return [UPPER, LOWER, UPPER, LOWER];
  if (days === 5) return [PUSH, PULL, LEGS, UPPER, LOWER];
  return [PUSH, PULL, LEGS, PUSH, PULL, LEGS];
}

function available(ex: Exercise, equipment: Equipment[]) {
  return ex.needs.length === 0 || ex.needs.some((n) => equipment.includes(n));
}

/** Bevorzugt Übungen mit dem „schwersten“ verfügbaren Equipment. */
function rank(ex: Exercise) {
  let score = 0;
  if (ex.needs.includes('barbell')) score += 4;
  if (ex.needs.includes('machines')) score += 3;
  if (ex.needs.includes('dumbbells') || ex.needs.includes('kettlebell')) score += 2;
  if (ex.needs.includes('pullupbar') || ex.needs.includes('medball')) score += 2;
  return score;
}

const HEALTH_FALLBACK: Pattern[] = ['core', 'pull_h', 'push_h', 'hinge', 'squat', 'mobility'];

/** Einsteiger beginnen mit Geräten, Kurzhanteln und Körpergewicht. Langhantel erst nach einer Einführung. */
export const isNovice = (p: Profile) => p.level === 'beginner' || p.experience === 'new';

/** Ausrüstung, die der Plan automatisch nutzen darf */
export const plannableEquipment = (p: Profile): Equipment[] => [
  ...p.equipment.filter((e) => e !== 'barbell' || !isNovice(p)),
  'bodyweight',
];

function pick(slot: Slot, profile: Profile, used: Set<string>, athleticDay: boolean): Exercise | undefined {
  const eq = plannableEquipment(profile);
  const allowed = (e: Exercise) =>
    available(e, eq) && !used.has(e.id) && !(profile.lifestyle === 'heavy' && e.heavyLoad) && allowedForHealth(e, profile.health);
  for (const id of slot.prefer ?? []) {
    const e = exerciseById(id);
    if (e && allowed(e)) return e;
  }
  const found = EXERCISES.filter(
    (e) => e.pattern === slot.pattern && allowed(e) && !e.manualOnly && (!e.sport || athleticDay),
  ).sort((a, b) => rank(b) - rank(a))[0];
  if (found) return found;
  // Ohne Band, Kabelzug oder Stange gibt es keine Zieh-Übung: dann eine Rückenübung am Boden
  if (slot.pattern === 'pull_h' || slot.pattern === 'pull_v') {
    const floor = ['back_extension', 'bird_dog'].map((id) => exerciseById(id)).find((e): e is Exercise => !!e && allowed(e));
    if (floor) return floor;
  }
  // Gesundheits-Check hat das Muster ausgeschlossen: schonende Ersatzübung aus Rumpf, Ziehen oder Drücken
  if (profile.health) {
    for (const pattern of HEALTH_FALLBACK) {
      const alt = EXERCISES.filter((e) => e.pattern === pattern && allowed(e) && !e.manualOnly && !e.sport).sort((a, b) => rank(b) - rank(a))[0];
      if (alt) return alt;
    }
  }
  return undefined;
}

/** Alltag „Viel im Sitzen“: jede Einheit braucht eine Zieh- und eine Hüftübung. Dafür fällt zuerst die Armübung weg. */
const HIP_IDS = ['hip_thrust', 'glute_bridge', 'glute_bridge_single'];
function applySitting(slots: Slot[]): Slot[] {
  const out = [...slots];
  // Reihenfolge, was ersetzt wird: Armübung, doppeltes Muster, Kniebeuge/Ausfallschritt, sonst die letzte Übung
  const replaceable = () => {
    const arms = out.map((x) => x.pattern).lastIndexOf('arms');
    if (arms >= 0) return arms;
    for (let i = out.length - 1; i > 0; i--) if (out.slice(0, i).some((x) => x.pattern === out[i].pattern)) return i;
    const leg = out.findIndex((x) => x.pattern === 'squat' || x.pattern === 'lunge');
    if (leg >= 0) return leg;
    const last = out.map((x) => x.pattern !== 'pull_h' && x.pattern !== 'hinge').lastIndexOf(true);
    return last >= 0 ? last : out.length - 1;
  };
  if (!out.some((x) => x.pattern === 'pull_h')) out[replaceable()] = { pattern: 'pull_h', prefer: ['face_pull'] };
  const hinge = out.findIndex((x) => x.pattern === 'hinge');
  if (hinge >= 0) out[hinge] = { pattern: 'hinge', prefer: HIP_IDS };
  else out[replaceable()] = { pattern: 'hinge', prefer: HIP_IDS };
  return out;
}

/** Alltag „Viel auf den Beinen“: höchstens 2 Beinübungen, der Rest wird Oberkörper oder Rumpf. */
function applyStanding(slots: Slot[]): Slot[] {
  const fillers: Pattern[] = ['pull_h', 'push_h', 'core', 'pull_v', 'push_v'];
  const usedPatterns = new Set(slots.map((x) => x.pattern));
  let legs = 0;
  return slots.map((slot) => {
    if (!LEG_PATTERNS.includes(slot.pattern)) return slot;
    legs += 1;
    if (legs <= 2) return slot;
    const filler = fillers.find((f) => !usedPatterns.has(f)) ?? 'core';
    usedPatterns.add(filler);
    return { pattern: filler };
  });
}

const COOLDOWN: Record<Lifestyle, string[]> = {
  sitting: ['mob_hip_flexor', 'mob_t_spine', 'mob_cat_cow', 'mob_90_90'],
  standing: ['mob_calf', 'mob_hamstring', 'mob_hip_flexor', 'mob_90_90'],
  heavy: ['mob_hamstring', 'mob_cat_cow', 'mob_hip_flexor', 'mob_lunge_rot'],
  shift: ['mob_lunge_rot', 'mob_hip_flexor', 'mob_t_spine', 'mob_hamstring'],
};

function cooldownFor(profile: Profile): PlannedExercise[] {
  // 15 Minuten: Beweglichkeit nur, wenn der Alltag es verlangt
  if (profile.sessionMinutes === 15 && profile.lifestyle !== 'sitting' && profile.lifestyle !== 'standing') return [];
  // Eine Übung pro Minute (30 s je Seite bzw. ca. 6 ruhige Wiederholungen)
  return COOLDOWN[profile.lifestyle]
    .filter((id) => {
      const ex = exerciseById(id);
      return !ex || allowedForHealth(ex, profile.health);
    })
    .slice(0, TIME[profile.sessionMinutes].cooldown)
    .map((id) => {
    const ex = exerciseById(id);
    return { exerciseId: id, sets: 1, reps: ex?.timed ? 30 : 6, restSec: 0 };
  });
}

/** Sekunden für eine geplante Übung (Arbeit plus Pausen zwischen den Sätzen plus kurzer Wechsel). */
function exerciseSeconds(e: PlannedExercise) {
  const ex = exerciseById(e.exerciseId);
  if (ex?.pattern === 'mobility') return 60;
  const work = ex?.timed ? e.reps * (ex.perSide ? 2 : 1) : WORK_SEC * (ex?.perSide ? 1.6 : 1);
  return e.sets * work + Math.max(0, e.sets - 1) * e.restSec + Math.min(60, e.restSec);
}

function dayMinutes(exercises: PlannedExercise[], cooldown: PlannedExercise[], warmup: number) {
  const sec = [...exercises, ...cooldown].reduce((sum, e) => sum + exerciseSeconds(e), 0);
  return warmup + sec / 60;
}

/** Kürzen, bis die Einheit in die Zeit passt: erst Sätze, dann Pausen, dann Übungen. */
function fitToTime(exercises: PlannedExercise[], cooldown: PlannedExercise[], warmup: number, budget: number) {
  const ex = exercises.map((e) => ({ ...e }));
  const fits = () => dayMinutes(ex, cooldown, warmup) <= budget;
  while (!fits()) {
    const reducible = [...ex].reverse().find((e) => e.sets > MIN_SETS);
    if (reducible) {
      reducible.sets -= 1;
      continue;
    }
    const restReducible = [...ex].reverse().find((e) => e.restSec > 30);
    if (restReducible) {
      restReducible.restSec = Math.max(30, restReducible.restSec - 15);
      continue;
    }
    if (ex.length > 2) {
      ex.pop();
      continue;
    }
    break;
  }
  return ex;
}

function buildDay(id: string, title: Text, focus: PlanDay['focus'], slots: Slot[], profile: Profile, note?: Text): PlanDay {
  const time = TIME[profile.sessionMinutes];
  const short = profile.sessionMinutes === 15;
  const scheme = (short ? SHORT_SCHEMES : SCHEMES)[profile.goal];
  const athleticDay = focus === 'athletic';
  const used = new Set<string>();
  const exercises: PlannedExercise[] = [];

  for (const slot of slots) {
    if (exercises.length >= time.count) break;
    const ex = pick(slot, profile, used, athleticDay);
    if (!ex) continue;
    used.add(ex.id);

    let sets = Math.min(time.maxSets, (athleticDay ? 3 : scheme.sets) + LEVEL_SET_ADJUST[profile.level]);
    const isLeg = LEG_PATTERNS.includes(ex.pattern);
    if (!athleticDay && isLeg && profile.lifestyle === 'standing') sets -= 1;
    if (!athleticDay && isLeg && profile.sportCategory !== 'none' && (profile.clubSessions ?? 0) >= 2) sets -= 1;
    if (profile.lifestyle === 'heavy') sets = Math.round(sets * 0.8);
    sets = Math.max(MIN_SETS, sets);

    let reps: number;
    if (ex.timed) reps = ex.pattern === 'combat' ? (short ? 90 : 180) : 30;
    else if (athleticDay && (ex.pattern === 'speed' || ex.pattern === 'power')) reps = ex.pattern === 'speed' ? 4 : 5;
    else reps = scheme.reps;

    const restSec = athleticDay
      ? ex.pattern === 'core'
        ? 60
        : short
          ? 60
          : 120
      : ex.pattern === 'core' || ex.pattern === 'arms'
        ? Math.min(60, scheme.restSec)
        : scheme.restSec;
    exercises.push({ exerciseId: ex.id, sets, reps, restSec });
  }

  const cooldown = cooldownFor(profile);
  const fitted = fitToTime(exercises, cooldown, time.warmup, profile.sessionMinutes);
  const minutes = Math.min(profile.sessionMinutes, Math.max(5, Math.ceil(dayMinutes(fitted, cooldown, time.warmup))));
  return { id, title, focus, exercises: fitted, cooldown, minutes, ...(note ? { note } : {}) };
}

const REGION_NAMES: Record<BodyRegion, Text> = {
  neck: { de: 'den Nacken', en: 'neck' },
  shoulder: { de: 'die Schulter', en: 'shoulder' },
  elbow_wrist: { de: 'Ellbogen und Handgelenk', en: 'elbow and wrist' },
  back: { de: 'den Rücken', en: 'back' },
  hip: { de: 'die Hüfte', en: 'hip' },
  knee: { de: 'das Knie', en: 'knee' },
  ankle_foot: { de: 'Sprunggelenk und Fuß', en: 'ankle and foot' },
};

/**
 * Einziger Weg der App zu einem Plan: gibt null zurück, solange der Gesundheits-Check einen Plan ausschließt
 * (Warnzeichen ohne ärztliche Klärung, Schwangerschaft).
 */
export function planFor(profile: Profile): Plan | null {
  return planBlock(profile.health) ? null : generatePlan(profile);
}

/**
 * Plan nach einer Änderung am Profil. War vorher wegen der Gesundheitsangaben kein Plan erlaubt, entsteht durch
 * bloßes Löschen oder Überspringen der Angaben keiner: Der Gesundheits-Check muss neu ausgefüllt werden.
 */
export function nextPlan(before: { profile: Profile | null; plan: Plan | null }, profile: Profile): Plan | null {
  const wasBlocked = !!before.profile && (!before.plan || !!planBlock(before.profile.health));
  if (!profile.health && wasBlocked) return null;
  return planFor(profile);
}

/** Passt ein vorhandener Plan noch zum Gesundheits-Check und zur Einsteiger-Regel? */
export function planFits(plan: Plan, profile: Profile): boolean {
  if (planBlock(profile.health)) return false;
  return plan.days.every((d) =>
    [...d.exercises, ...d.cooldown].every((e) => {
      const ex = exerciseById(e.exerciseId);
      if (!ex) return true;
      if (isNovice(profile) && !available(ex, plannableEquipment(profile))) return false;
      return allowedForHealth(ex, profile.health);
    }),
  );
}

/**
 * Nach dem Laden oder Abgleichen: ein Plan, der nicht (mehr) zum Gesundheits-Check passt, wird ersetzt
 * oder entfernt. Die Hinweise werden aus dem Profil neu berechnet, sie werden nicht gespeichert.
 */
export function safePlan(plan: Plan | null, profile: Profile | null): Plan | null {
  if (!plan || !profile || plan.days.length === 0) return null;
  if (!planFits(plan, profile)) return planFor(profile);
  return { ...plan, hints: planHints(profile) };
}

/** Reine Berechnung. In der App immer planFor() verwenden, damit die Gesundheitsregeln gelten. */
export function generatePlan(profile: Profile): Plan {
  const days = Math.min(6, Math.max(1, profile.daysPerWeek));
  const program = athleticProgram(profile);
  const withAthletic = program !== null && days >= 3;
  const templates = strengthTemplates(withAthletic ? days - 1 : days);
  const count = TIME[profile.sessionMinutes].count;

  const planDays: PlanDay[] = templates.map((tpl, i) => {
    let slots = tpl.slots;
    if (profile.lifestyle === 'sitting') slots = applySitting(slots.slice(0, count));
    if (profile.lifestyle === 'standing') slots = applyStanding(slots);
    return buildDay(`d${i + 1}`, tpl.title, tpl.focus, slots, profile);
  });

  if (withAthletic && program) {
    const prog = PROGRAMS[program];
    planDays.push(buildDay(`d${planDays.length + 1}`, prog.title, 'athletic', prog.slots, profile, prog.note));
  }

  return {
    createdAt: new Date().toISOString(),
    days: planDays,
    suggestedWeekdays: profile.lifestyle === 'shift' ? [] : suggestedWeekdays(planDays.length),
    hints: planHints(profile),
  };
}

/** Hinweise zum Plan. Sie lassen auf Gesundheitsangaben schließen und werden deshalb nie gespeichert oder hochgeladen. */
export function planHints(profile: Profile): Text[] {
  const days = Math.min(6, Math.max(1, profile.daysPerWeek));
  const hints: Text[] = [];
  if (profile.lifestyle === 'heavy') {
    hints.push({
      de: 'Beende jeden Satz 2 bis 3 Wiederholungen, bevor gar nichts mehr geht. Jede 4. Woche wird automatisch leichter.',
      en: 'Stop every set 2 to 3 reps before you could not do another. Every 4th week is automatically lighter.',
    });
    if (days > 4) {
      hints.push({
        de: 'Mit deinem Job reichen oft 3 bis 4 Einheiten. Mehr geht, gönn dir aber zwischen zwei Einheiten einen Ruhetag.',
        en: 'With your job, 3 to 4 sessions are often enough. More is fine, but keep a rest day between two sessions.',
      });
    }
  }
  if (suggestCheckup(profile.health)) {
    hints.unshift({
      de: 'Wegen deiner Angaben im Gesundheits-Check: Bitte kläre vor dem Start ärztlich ab, ob und wie du trainieren kannst. RABYFIT ersetzt keine ärztliche Beratung.',
      en: 'Because of your health check answers: please check with a doctor before you start whether and how you can train. RABYFIT does not replace medical advice.',
    });
  }
  if (profile.health?.redFlags.length && profile.health.clearedAt) {
    hints.unshift({
      de: 'Du hast bestätigt, dass dein Training ärztlich geklärt ist. Wir planen trotzdem schonend, ohne Sprünge, Sprints, Intervalle und schweres Kreuzheben. Bei Schmerzen in der Brust oder Schwindel sofort aufhören und ärztliche Hilfe holen.',
      en: 'You confirmed that a doctor has cleared you to train. We still plan gently, without jumps, sprints, intervals or heavy deadlifts. If you get chest pain or feel dizzy, stop right away and get medical help.',
    });
  }
  if (isNovice(profile) && profile.equipment.includes('barbell')) {
    hints.push({
      de: 'Du startest mit Geräten, Kurzhanteln und Körpergewicht. Langhantel-Übungen kommen erst dazu, wenn dir jemand die Technik gezeigt hat. Ändere dann im Profil deine Trainingserfahrung.',
      en: 'You start with machines, dumbbells and bodyweight. Barbell exercises come later, once someone has shown you the technique. Then update your training experience in your profile.',
    });
  }
  const regions = recentRegions(profile.health);
  if (regions.length) {
    hints.push({
      de: `Übungen, die ${regions.map((r) => REGION_NAMES[r].de).join(', ')} stark belasten, haben wir vorerst weggelassen. Bei Schmerzen eine Übung sofort abbrechen.`,
      en: `We left out exercises that put a lot of load on your ${regions.map((r) => REGION_NAMES[r].en).join(', ')} for now. Stop any exercise right away if it hurts.`,
    });
  }
  if (profile.lifestyle === 'shift') {
    hints.push({
      de: 'Kein fester Wochentag: Trainier, wann es passt. Nach einer Nachtschicht lieber kurz und locker.',
      en: 'No fixed weekdays: train whenever it fits. After a night shift, keep it short and easy.',
    });
  }

  return hints;
}

/** Vorschlag für Wochentage (Mo = 0). Keine Pflicht. */
export function suggestedWeekdays(n: number): number[] {
  const map: Record<number, number[]> = {
    1: [2],
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 4, 5],
    6: [0, 1, 2, 3, 4, 5],
  };
  return map[Math.min(6, Math.max(1, n))];
}

/**
 * Nächstes Training: Der Plan ist eine Reihenfolge. Nach der zuletzt erledigten Einheit kommt die nächste.
 * Verpasste Tage verschieben den Plan einfach, nichts wird nachgeholt oder verdoppelt.
 * `logs` ist neueste zuerst sortiert.
 */
export function nextPlanDay(plan: Plan, logs: WorkoutLog[]): PlanDay {
  const last = logs.find((l) => l.date >= plan.createdAt && plan.days.some((d) => d.id === l.dayId));
  if (!last) return plan.days[0];
  const idx = plan.days.findIndex((d) => d.id === last.dayId);
  return plan.days[(idx + 1) % plan.days.length];
}

/** Alltag „Körperlich schwer“: jede 4. Woche ist leichter (1 Satz weniger). */
export function isDeloadWeek(plan: Plan, profile: Profile, date = new Date()): boolean {
  if (profile.lifestyle !== 'heavy') return false;
  const weeks = Math.floor((date.getTime() - new Date(plan.createdAt).getTime()) / (7 * 24 * 3600 * 1000));
  return (weeks + 1) % 4 === 0;
}

/** Dauer einer Einheit in Minuten */
export function estimateMinutes(day: PlanDay) {
  return day.minutes;
}

/** Tagesziele Ernährung (Mifflin-St Jeor). Erst mit der Ernährungs-Erweiterung aktiv; braucht Körperdaten. */
export function nutritionTargets(p: Profile, body?: { weightKg: number; heightCm: number; age: number }) {
  if (!body) return null;
  const sexAdj = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  const bmr = 10 * body.weightKg + 6.25 * body.heightCm - 5 * body.age + sexAdj;
  const activity = 1.2 + Math.min(6, p.daysPerWeek) * 0.075;
  let kcal = bmr * activity;
  if (p.goal === 'fatloss') kcal -= 400;
  if (p.goal === 'muscle') kcal += 250;
  const protein = Math.round(body.weightKg * (p.goal === 'fatloss' ? 2.0 : 1.8));
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const waterMl = Math.round((body.weightKg * 35) / 250) * 250;
  return { kcal: Math.round(kcal / 10) * 10, protein, carbs, fat, waterMl };
}

/**
 * Trainingssteuerung: eine geplante Einheit an die heute verfügbare Zeit anpassen.
 * Gleiche Regel wie beim Planen: erst Sätze, dann Pausen, dann die letzten Übungen kürzen.
 * Mehr Zeit als geplant ändert nichts (der Plan bleibt die Obergrenze).
 */
export function fitDayToMinutes(day: PlanDay, minutes: SessionMinutes): PlanDay {
  if (minutes >= day.minutes) return day;
  const time = TIME[minutes];
  const cooldown = day.cooldown.slice(0, Math.max(1, Math.round(time.cooldown / 1.5)));
  const exercises = fitToTime(day.exercises, cooldown, time.warmup, minutes);
  const est = Math.min(minutes, Math.max(5, Math.ceil(dayMinutes(exercises, cooldown, time.warmup))));
  return { ...day, exercises, cooldown, minutes: est };
}
