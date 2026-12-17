/**
 * Muskel-Kennungen für Körperkarte, Übungsdetails und Filter.
 * Die Kennungen (englisch, fest) sind die gleichen wie in der späteren Datenbank
 * (abgestimmt mit dem Konzept „Wissensdatenbank“, Stufe „Gruppe“). Nie umbenennen, nur ergänzen.
 */
export type Region =
  | 'neck'
  | 'shoulders'
  | 'chest'
  | 'arms'
  | 'core'
  | 'upper_back'
  | 'lower_back'
  | 'hips'
  | 'glutes'
  | 'thighs'
  | 'calves'
  | 'spine'
  | 'full_body';

export type MuscleGroup = {
  id: string;
  region: Region;
  /** Wo sie auf der Körperkarte sichtbar ist */
  view: ('front' | 'back')[];
  name: { de: string; en: string };
};

export const MUSCLE_GROUPS: MuscleGroup[] = [
  { id: 'neck', region: 'neck', view: ['front', 'back'], name: { de: 'Nacken', en: 'Neck' } },
  { id: 'deltoids', region: 'shoulders', view: ['front', 'back'], name: { de: 'Schultern', en: 'Shoulders' } },
  { id: 'pectorals', region: 'chest', view: ['front'], name: { de: 'Brust', en: 'Chest' } },
  { id: 'biceps', region: 'arms', view: ['front'], name: { de: 'Bizeps', en: 'Biceps' } },
  { id: 'triceps', region: 'arms', view: ['back'], name: { de: 'Trizeps', en: 'Triceps' } },
  { id: 'abdominals', region: 'core', view: ['front'], name: { de: 'Bauch und Rumpf', en: 'Abs and core' } },
  { id: 'trapezius_rhomboids', region: 'upper_back', view: ['back'], name: { de: 'Oberer Rücken', en: 'Upper back' } },
  { id: 'latissimus', region: 'upper_back', view: ['back'], name: { de: 'Breiter Rückenmuskel', en: 'Lats' } },
  { id: 'erector_spinae', region: 'lower_back', view: ['back'], name: { de: 'Unterer Rücken', en: 'Lower back' } },
  { id: 'hip_flexors', region: 'hips', view: ['front'], name: { de: 'Hüftbeuger', en: 'Hip flexors' } },
  { id: 'gluteals', region: 'glutes', view: ['back'], name: { de: 'Gesäß', en: 'Glutes' } },
  { id: 'quadriceps', region: 'thighs', view: ['front'], name: { de: 'Oberschenkel vorne', en: 'Quads' } },
  { id: 'hamstrings', region: 'thighs', view: ['back'], name: { de: 'Oberschenkel hinten', en: 'Hamstrings' } },
  { id: 'calves', region: 'calves', view: ['back'], name: { de: 'Waden', en: 'Calves' } },
  { id: 'spine_mobility', region: 'spine', view: ['back'], name: { de: 'Wirbelsäule', en: 'Spine' } },
  { id: 'hip_mobility', region: 'hips', view: ['front', 'back'], name: { de: 'Hüfte', en: 'Hips' } },
  { id: 'full_body', region: 'full_body', view: ['front', 'back'], name: { de: 'Ganzkörper', en: 'Full body' } },
];

export const muscleById = (id: string) => MUSCLE_GROUPS.find((m) => m.id === id);

/** Übersetzt die einfachen Muskel-Angaben aus exercises.ts in feste Kennungen. */
export const LEGACY_MUSCLE_MAP: Record<string, string[]> = {
  quads: ['quadriceps'],
  glutes: ['gluteals'],
  hamstrings: ['hamstrings'],
  back: ['latissimus', 'trapezius_rhomboids'],
  chest: ['pectorals'],
  triceps: ['triceps'],
  shoulders: ['deltoids'],
  lats: ['latissimus'],
  biceps: ['biceps'],
  upper_back: ['trapezius_rhomboids'],
  core: ['abdominals'],
  lower_back: ['erector_spinae'],
  legs: ['quadriceps', 'hamstrings', 'gluteals', 'calves'],
  full: ['full_body'],
  neck: ['neck'],
  hip_flexors: ['hip_flexors'],
  hips: ['hip_mobility'],
  spine: ['spine_mobility'],
  calves: ['calves'],
};
