import { router } from 'expo-router';

import { MEALS, type Food, type Meal } from './nutrition';

export type FoodParams = { date?: string; meal?: string; food?: string; entry?: string; code?: string; name?: string };

export const readMeal = (m: string | undefined, fallback: Meal): Meal => (MEALS.includes(m as Meal) ? (m as Meal) : fallback);
export const readDate = (d: string | undefined, today: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today ? d : today);

export function readFood(json: string | undefined): Food | null {
  try {
    const f = JSON.parse(json ?? '') as Food;
    return f && typeof f.id === 'string' && typeof f.name === 'string' && Number.isFinite(f.per100?.kcal) ? f : null;
  } catch {
    return null;
  }
}

/** Zurück zur Ernährungs-Seite, egal wie viele Schritte offen sind */
export function backToDiary() {
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/nutrition');
}
