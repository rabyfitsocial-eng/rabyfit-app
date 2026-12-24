import type { HealthCheck } from './health';
import type { Equipment } from './exercises';

export type Goal = 'muscle' | 'fatloss' | 'strength' | 'fitness' | 'athletic';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Location = 'gym' | 'home' | 'outdoor';
export type Sex = 'male' | 'female' | 'unspecified';
export type Lang = 'de' | 'en';

/** Alltag: bestimmt die Alltags-Regeln im Plan */
export type Lifestyle = 'sitting' | 'standing' | 'heavy' | 'shift';
export type Experience = 'new' | 'mid' | 'long';
export type SessionMinutes = 15 | 30 | 45 | 60;
export type AgeGroup = '16-19' | '20-29' | '30-39' | '40-49' | '50-59' | '60+';
export type ClubSessions = 0 | 2 | 3;

export type SportCategory = 'none' | 'team' | 'combat' | 'individual';
export type SportDetail =
  | 'soccer'
  | 'football'
  | 'basketball'
  | 'handball'
  | 'other_team'
  | 'boxing'
  | 'mma'
  | 'bjj'
  | 'wrestling'
  | 'other_combat'
  | 'golf'
  | 'tennis'
  | 'running'
  | 'swimming'
  | 'other_individual';

export type Profile = {
  goal: Goal;
  lifestyle: Lifestyle;
  sportCategory: SportCategory;
  /** Optional: genaue Sportart */
  sportDetail?: SportDetail;
  /** Optional: Vereinstrainings pro Woche (0, 1–2 = 2, 3+ = 3) */
  clubSessions?: ClubSessions;
  experience: Experience;
  /** Aus Erfahrung abgeleitet, später durch den Level-Test ersetzt */
  level: Level;
  daysPerWeek: number;
  sessionMinutes: SessionMinutes;
  location: Location;
  equipment: Equipment[];
  ageGroup: AgeGroup;
  sex: Sex;
  /** Zeitpunkt der Einwilligung (ISO). Ohne Einwilligung kein Profil. */
  consentAt: string;
  /** Freiwilliger Gesundheits-Check mit eigener Einwilligung (Art. 9 DSGVO). Fehlt er, wird nichts angepasst. */
  health?: HealthCheck;
};

export type PlannedExercise = {
  exerciseId: string;
  sets: number;
  /** Wiederholungen, oder Sekunden bei zeitbasierten Übungen */
  reps: number;
  restSec: number;
};

export type PlanDay = {
  id: string;
  title: { de: string; en: string };
  focus: 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'athletic';
  exercises: PlannedExercise[];
  /** Geschätzte Dauer inkl. Aufwärmen und Beweglichkeit, nie über der gewählten Zeit */
  minutes: number;
  /** Beweglichkeit am Ende (Alltags-Regeln) */
  cooldown: PlannedExercise[];
  /** Ehrlicher Hinweis, z. B. wenn es für die Sportart noch keine eigene Einheit gibt */
  note?: { de: string; en: string };
};

export type Plan = {
  createdAt: string;
  /** Feste Reihenfolge der Einheiten. Verpasste Einheiten verschieben sich einfach. */
  days: PlanDay[];
  /** Vorgeschlagene Wochentage (Mo = 0). Leer bei Schichtdienst. */
  suggestedWeekdays: number[];
  /** Hinweise aus den Alltags-Regeln, z. B. bei schwerer Arbeit und vielen Tagen */
  hints: { de: string; en: string }[];
};

export type LoggedSet = { reps: number; weight: number; done: boolean; /** Wiederholungen im Tank (0–4), freiwillig */ rir?: number;
  /** Wiederholungen kamen aus der Kamera-Zählung (nicht selbst eingetragen) */
  source?: 'camera';
};

export type WorkoutLog = {
  id: string;
  dayId: string;
  date: string;
  durationMin: number;
  exercises: { exerciseId: string; sets: LoggedSet[] }[];
};

export type WeightEntry = { date: string; kg: number };

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string };
