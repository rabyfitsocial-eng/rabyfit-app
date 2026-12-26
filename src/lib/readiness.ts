/**
 * Tages-Check für Recovery. Die Zahl ist bewusst einfach und durchschaubar:
 * Durchschnitt der 4 eigenen Angaben (1 bis 5), umgerechnet auf 0 bis 100.
 * Keine Gesundheitsmessung, keine Diagnose.
 */
import type { CatalogExercise } from './catalog';
import type { WorkoutLog } from './types';

export type CheckIn = {
  /** Tag (YYYY-MM-DD, lokale Zeit) */
  date: string;
  /** 1 = sehr schlecht, 5 = sehr gut */
  form: number;
  sleep: number;
  /** 5 = Muskeln fühlen sich frisch an */
  muscles: number;
  /** 5 = Alltag und Training waren zuletzt leicht */
  load: number;
};

export type Advice = 'train' | 'trainLighter' | 'recover';

export function readinessScore(c: Pick<CheckIn, 'form' | 'sleep' | 'muscles' | 'load'>): number {
  const avg = (c.form + c.sleep + c.muscles + c.load) / 4;
  return Math.round(avg * 20);
}

/** Empfehlung nach festen Regeln. Ein einzelner sehr niedriger Wert (1) bremst immer. */
export function adviceFor(c: Pick<CheckIn, 'form' | 'sleep' | 'muscles' | 'load'>): Advice {
  const score = readinessScore(c);
  const min = Math.min(c.form, c.sleep, c.muscles, c.load);
  if (score < 50 || min === 1) return 'recover';
  if (score < 70 || min === 2) return 'trainLighter';
  return 'train';
}

export const RATINGS = ['form', 'sleep', 'muscles', 'load'] as const;
export type Rating = (typeof RATINGS)[number];

/** Welche Angaben heute bremsen: die niedrigsten, sofern sie bei 1 oder 2 liegen. Leer heißt: keine einzelne Angabe ist der Grund. */
export function limiting(c: Pick<CheckIn, Rating>): Rating[] {
  const min = Math.min(...RATINGS.map((k) => c[k]));
  return min <= 2 ? RATINGS.filter((k) => c[k] === min) : [];
}

export type AdviceReason = 'shortSleepAndForm' | 'shortSleepAndLoad';

/**
 * Empfehlung für heute aus Tagesform, Schlaf und Trainingsbelastung zusammen.
 * Kurzer Schlaf allein ändert nichts. Nur wenn zusätzlich das eigene Befinden oder die Belastung
 * nicht gut ist, wird aus „wie geplant“ ein „etwas leichter“. Mehr als das bewirkt er nie.
 * Regel von Ramy am 25.12.2026 freigegeben.
 */
export function adviceToday(
  c: Pick<CheckIn, 'form' | 'sleep' | 'muscles' | 'load'>,
  ctx: { shortSleep: boolean; loadJump: boolean },
): { advice: Advice; reason?: AdviceReason } {
  const advice = adviceFor(c);
  if (advice !== 'train' || !ctx.shortSleep) return { advice };
  if (c.form <= 3 || c.muscles <= 3) return { advice: 'trainLighter', reason: 'shortSleepAndForm' };
  if (c.load <= 3 || ctx.loadJump) return { advice: 'trainLighter', reason: 'shortSleepAndLoad' };
  return { advice };
}

/** Lokales Datum als YYYY-MM-DD (nicht UTC, damit der Check um Mitternacht wechselt) */
export function localDay(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function checkInFor(list: CheckIn[], day = localDay()) {
  return list.find((c) => c.date === day);
}

/**
 * Muskelgruppen, die in den letzten `hours` Stunden trainiert wurden (erledigte Sätze),
 * mit Anzahl Sätze. Hauptmuskeln zählen voll, Hilfsmuskeln halb.
 */
export function recentMuscleLoad(logs: WorkoutLog[], byId: (id: string) => CatalogExercise | undefined, now = new Date(), hours = 72) {
  const since = now.getTime() - hours * 3600 * 1000;
  const load = new Map<string, number>();
  for (const log of logs) {
    if (new Date(log.date).getTime() < since) continue;
    for (const ex of log.exercises) {
      const done = ex.sets.filter((s) => s.done).length;
      if (!done) continue;
      const e = byId(ex.exerciseId);
      if (!e) continue;
      for (const m of e.primaryMuscles) load.set(m, (load.get(m) ?? 0) + done);
      for (const m of e.secondaryMuscles) load.set(m, (load.get(m) ?? 0) + done / 2);
    }
  }
  return [...load.entries()].sort((a, b) => b[1] - a[1]).map(([muscle, sets]) => ({ muscle, sets }));
}
