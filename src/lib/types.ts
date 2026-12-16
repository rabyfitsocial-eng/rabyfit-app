import type { Equipment } from './exercises';

export type Goal = 'muscle' | 'fatloss' | 'strength' | 'fitness' | 'athletic';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Location = 'gym' | 'home' | 'outdoor';
export type Sex = 'male' | 'female' | 'diverse';
export type Sport = 'none' | 'football' | 'combat';
export type Lang = 'de' | 'en';

export type Profile = {
  goal: Goal;
  level: Level;
  daysPerWeek: number;
  location: Location;
  equipment: Equipment[];
  age: number;
  weightKg: number;
  heightCm: number;
  sex: Sex;
  sport: Sport;
  position: string;
  healthConsent: boolean;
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
};

export type Plan = {
  createdAt: string;
  days: PlanDay[];
};

export type LoggedSet = { reps: number; weight: number; done: boolean };

export type WorkoutLog = {
  id: string;
  dayId: string;
  date: string;
  durationMin: number;
  exercises: { exerciseId: string; sets: LoggedSet[] }[];
};

export type WeightEntry = { date: string; kg: number };

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string };
