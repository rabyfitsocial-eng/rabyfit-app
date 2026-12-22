/**
 * Level-Test mit 5 einfachen Tests. Fitness-Einstufung, keine Gesundheitsmessung.
 *
 * VORLÄUFIGE GRENZWERTE: angelehnt an verbreitete Normwerte (Liegestütze nach CSEP,
 * 1-Minuten-Aufstehtest nach Strassmann 2013, Unterarmstütz nach Strand 2014),
 * vereinfacht auf drei Stufen. Ramy prüft und passt sie als Trainer an, bevor die App veröffentlicht wird.
 */
import type { AgeGroup, Level, Sex } from './types';
import { planBlock, type HealthCheck } from './health';

export type TestId = 'pushups' | 'sitToStand' | 'plank' | 'singleLeg' | 'reach';
export const TESTS: TestId[] = ['pushups', 'sitToStand', 'plank', 'singleLeg', 'reach'];

/** Wie wird gemessen? */
export const TEST_KIND: Record<TestId, 'reps' | 'reps60' | 'seconds' | 'choice'> = {
  pushups: 'reps', // so viele saubere Wiederholungen wie möglich, ohne Pause
  sitToStand: 'reps60', // Aufstehen und Hinsetzen in 60 Sekunden
  plank: 'seconds', // Unterarmstütz halten, bis die Form nicht mehr sauber ist
  singleLeg: 'seconds', // Einbeinstand, Augen offen, schwächere Seite, höchstens 60 s
  reach: 'choice', // Vorbeugen mit gestreckten Beinen: wie weit kommen die Finger?
};

/** Übung für die Animation */
export const TEST_DEMO: Record<TestId, string | null> = {
  pushups: 'pushup',
  sitToStand: 'office_sit_stand',
  plank: 'plank',
  singleLeg: 'test_single_leg',
  reach: 'mob_hamstring',
};

export type ReachChoice = 'knees' | 'shins' | 'toes' | 'floor';
export const REACH_CHOICES: ReachChoice[] = ['knees', 'shins', 'toes', 'floor'];

/** 1 = Einstieg, 2 = Mittel, 3 = Stark */
export type Rating = 1 | 2 | 3;

export type TestResult = { id: TestId; value: number; rating: Rating };

export type LevelTestRun = {
  date: string;
  results: TestResult[];
  skipped: TestId[];
  level: Level;
};

type Band = [low: number, high: number]; // unter low = 1, ab high = 3

const PUSHUPS: Record<'male' | 'female', Record<AgeGroup, Band>> = {
  // Männer: volle Liegestütze. Frauen: Liegestütze auf den Knien (wie bei CSEP).
  male: { '16-19': [19, 31], '20-29': [17, 29], '30-39': [12, 25], '40-49': [10, 21], '50-59': [7, 17], '60+': [5, 16] },
  female: { '16-19': [13, 26], '20-29': [12, 25], '30-39': [10, 22], '40-49': [8, 18], '50-59': [7, 15], '60+': [5, 14] },
};

/** Ungefähre Mittelwerte im 1-Minuten-Aufstehtest je Altersgruppe */
const STS_MEDIAN: Record<AgeGroup, number> = { '16-19': 50, '20-29': 50, '30-39': 47, '40-49': 44, '50-59': 40, '60+': 33 };

const older = (a: AgeGroup) => a === '50-59' || a === '60+';

export function bandFor(id: Exclude<TestId, 'reach'>, age: AgeGroup, sex: Sex): Band {
  switch (id) {
    case 'pushups': {
      if (sex === 'unspecified') {
        const m = PUSHUPS.male[age];
        const f = PUSHUPS.female[age];
        return [Math.round((m[0] + f[0]) / 2), Math.round((m[1] + f[1]) / 2)];
      }
      return PUSHUPS[sex][age];
    }
    case 'sitToStand': {
      const med = STS_MEDIAN[age];
      return [Math.round(med * 0.8), Math.round(med * 1.2)];
    }
    case 'plank':
      return older(age) ? [20, 60] : [30, 90];
    case 'singleLeg':
      return age === '60+' ? [15, 45] : [30, 60];
  }
}

const REACH_RATING: Record<ReachChoice, Rating> = { knees: 1, shins: 1, toes: 2, floor: 3 };
export const REACH_VALUE: Record<ReachChoice, number> = { knees: 0, shins: 1, toes: 2, floor: 3 };

export function rate(id: TestId, value: number, age: AgeGroup, sex: Sex): Rating {
  if (id === 'reach') {
    const choice = REACH_CHOICES[Math.max(0, Math.min(3, Math.round(value)))];
    return REACH_RATING[choice];
  }
  const [low, high] = bandFor(id, age, sex);
  if (value < low) return 1;
  if (value >= high) return 3;
  return 2;
}

/** Gesamtstufe aus dem Durchschnitt der gemachten Tests */
export function levelFrom(results: TestResult[]): Level {
  if (!results.length) return 'beginner';
  const avg = results.reduce((s, r) => s + r.rating, 0) / results.length;
  if (avg < 1.7) return 'beginner';
  if (avg < 2.4) return 'intermediate';
  return 'advanced';
}

/** Tests, die wegen frischer Beschwerden aus dem Gesundheits-Check nicht angeboten werden */
export function testsToSkip(h?: HealthCheck): TestId[] {
  if (!h) return [];
  const skip = new Set<TestId>();
  const recent = h.injuries.filter((i) => i.status === 'recent').map((i) => i.region);
  if (recent.some((r) => r === 'shoulder' || r === 'elbow_wrist')) {
    skip.add('pushups');
    skip.add('plank');
  }
  if (recent.some((r) => r === 'knee' || r === 'hip' || r === 'ankle_foot')) {
    skip.add('sitToStand');
    skip.add('singleLeg');
  }
  if (recent.includes('back')) {
    skip.add('reach');
    skip.add('plank');
  }
  // Tests bis an die Grenze: bei Warnzeichen (auch nach Freigabe) und in der Schwangerschaft gar nicht
  if (h.redFlags.length || planBlock(h)) TESTS.forEach((t) => skip.add(t));
  return TESTS.filter((t) => skip.has(t));
}
