/**
 * Angefangene Einrichtung: bleibt nur auf dem Handy, damit man nach einer Unterbrechung weitermachen kann.
 * Gesundheitsangaben gehören nie hierher, für sie gibt es eine eigene Einwilligung.
 */
import type { KV } from './persistence';
import type { Profile } from './types';

/** Antworten während der Einrichtung: nichts vorausgewählt */
export type Answers = Partial<Omit<Profile, 'level' | 'consentAt' | 'health'>> & { consent?: boolean };
export type OnboardingDraft = { step: number; answers: Answers };

/** Schritte: 0 Begrüßung, 1 Ziel, 2 Alltag, 3 Rhythmus, 4 Ort, 5 Trainingsfigur (freiwillig), 6 Über dich, 7 Daten, 8 Gesundheit, 9 Plan */
export const FIGURE = 5;
export const HEALTH = 8;
export const LAST = 9;

export function answeredStep(step: number, a: Answers): boolean {
  switch (step) {
    case 1:
      return !!a.goal;
    case 2:
      return !!a.lifestyle && !!a.sportCategory;
    case 3:
      return !!a.experience && !!a.daysPerWeek && !!a.sessionMinutes;
    case 4:
      return !!a.location && (a.location === 'gym' || (a.equipment?.length ?? 0) > 0);
    case 6:
      return !!a.ageGroup && !!a.sex;
    case 7:
      return !!a.consent;
    default:
      return true;
  }
}

const KEYS: (keyof Answers)[] = [
  'goal',
  'lifestyle',
  'sportCategory',
  'sportDetail',
  'clubSessions',
  'experience',
  'daysPerWeek',
  'sessionMinutes',
  'location',
  'equipment',
  'ageGroup',
  'sex',
  'consent',
];

/** Liest den Zwischenstand. Fehlt unterwegs eine Antwort, geht es genau dort weiter. */
export function parseOnboarding(raw: string | null): OnboardingDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as OnboardingDraft | null;
    if (!d || typeof d.step !== 'number' || !d.answers || typeof d.answers !== 'object') return null;
    const answers = Object.fromEntries(KEYS.filter((k) => d.answers[k] !== undefined).map((k) => [k, d.answers[k]])) as Answers;
    if (answers.equipment && !Array.isArray(answers.equipment)) delete answers.equipment;
    let step = 0;
    while (step < Math.min(HEALTH, Math.floor(d.step)) && answeredStep(step, answers)) step++;
    return { step, answers };
  } catch {
    return null;
  }
}

export function createOnboardingStore(kv: KV, key: string) {
  let current: OnboardingDraft | null = null;
  // Nacheinander schreiben, damit nach dem Löschen nichts Altes zurückkommt
  let queue: Promise<unknown> = Promise.resolve();
  return {
    get: () => current,
    load: async () => {
      current = parseOnboarding(await kv.getItem(key));
    },
    set: (d: OnboardingDraft | null): Promise<unknown> => {
      current = d;
      const text = d && JSON.stringify(d);
      // Geht das Speichern schief, läuft die Einrichtung trotzdem weiter
      queue = queue.then(() => (text ? kv.setItem(key, text) : kv.removeItem(key))).catch(() => undefined);
      return queue;
    },
  };
}
