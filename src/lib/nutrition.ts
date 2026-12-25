/**
 * Ernährung: Tagebuch, Tagesziel und Mengen. Ohne React, damit alles testbar ist.
 *
 * Alle Rechenwerte hier sind VORLÄUFIG, bis Ramy sie fachlich freigibt. Das Ziel ist eine Schätzung
 * für gesunde Erwachsene, keine Diät- oder Therapieempfehlung.
 */
import type { HealthCheck } from './health';
import type { Goal, Lifestyle, Profile, Sex } from './types';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** Nährwerte, bei Lebensmitteln immer je 100 g (oder 100 ml) */
export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number };

export type FoodSource = 'bls' | 'off' | 'own' | 'ai';
export type Food = {
  id: string;
  name: string;
  brand?: string;
  source: FoodSource;
  per100: Nutrients;
  /** Übliche Portion in Gramm: laut Packung, bei BLS-Lebensmitteln ein Richtwert */
  servingG?: number;
};

export type DiaryEntry = {
  id: string;
  /** Tag in Ortszeit (YYYY-MM-DD) */
  date: string;
  meal: Meal;
  food: Food;
  grams: number;
};

export type Body = { weightKg: number; heightCm: number; age: number };
export type NutritionGoal = {
  mode: 'auto' | 'own';
  /** Nur bei eigenem Ziel */
  ownKcal?: number;
  /** Nur bei berechnetem Ziel, mit Einwilligung. Bleibt auf dem Handy. */
  body?: Body;
  consentAt?: string;
};
export type NutritionState = {
  goal: NutritionGoal | null;
  diary: DiaryEntry[];
  /** Einwilligung, Essensfotos an den KI-Dienst zu senden (ISO-Zeit) */
  photoConsentAt?: string;
};
export const emptyNutrition: NutritionState = { goal: null, diary: [] };

/** So viele Tage bleibt das Tagebuch auf dem Handy. Der Gesamtstand liegt in einem Speicherfeld, das auf Android begrenzt ist. */
export const DIARY_DAYS = 180;

// ---------- Rechnen ----------
export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function portion(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  return { kcal: per100.kcal * f, protein: per100.protein * f, carbs: per100.carbs * f, fat: per100.fat * f };
}

/** Mehr als reines Fett (900 kcal) oder mehr als 100 g Nährstoffe je 100 g kann nicht stimmen. Etwas Luft für Rundung. */
export const validPer100 = (n: Nutrients) => n.kcal <= 905 && n.protein + n.carbs + n.fat <= 105;

export function total(entries: DiaryEntry[]): Nutrients {
  return entries.reduce((a, e) => {
    const n = portion(e.food.per100, e.grams);
    return { kcal: a.kcal + n.kcal, protein: a.protein + n.protein, carbs: a.carbs + n.carbs, fat: a.fat + n.fat };
  }, ZERO);
}

export const entriesFor = (diary: DiaryEntry[], date: string) => diary.filter((e) => e.date === date);

/** „1,5“ und „1.5“ sind beide richtig. Null bei leer, negativ oder keiner Zahl. */
export function parseAmount(text: string): number | null {
  const s = text.trim().replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return null;
  return Number(s);
}

export function shiftDay(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const x = new Date(y, m - 1, d + days, 12);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Vorschlag nach Uhrzeit */
export function mealForHour(hour: number): Meal {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}

/** Neuer oder geänderter Eintrag, alte Tage fallen heraus */
export function putEntry(diary: DiaryEntry[], entry: DiaryEntry, today: string): DiaryEntry[] {
  const oldest = shiftDay(today, -DIARY_DAYS);
  const at = diary.findIndex((e) => e.id === entry.id);
  const next = at >= 0 ? diary.map((e, i) => (i === at ? entry : e)) : [...diary, entry];
  return next.filter((e) => e.date >= oldest);
}

/** Zuletzt gegessen: neueste zuerst, jedes Lebensmittel einmal, mit der letzten Menge */
export function recentFoods(diary: DiaryEntry[], limit = 12): { food: Food; grams: number }[] {
  const seen = new Set<string>();
  const out: { food: Food; grams: number }[] = [];
  for (let i = diary.length - 1; i >= 0 && out.length < limit; i--) {
    const { food, grams } = diary[i];
    if (seen.has(food.id)) continue;
    seen.add(food.id);
    out.push({ food, grams });
  }
  return out;
}

// ---------- Woche ----------
export type WeekDay = { date: string; sum: Nutrients; meals: Record<Meal, number> };
export type EatenFood = { id: string; name: string; count: number; kcal: number };

/** Montag der Woche, in der dieser Tag liegt */
export function weekStartOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return shiftDay(date, -((new Date(y, m - 1, d, 12).getDay() + 6) % 7));
}

/** Kalorien je Mahlzeit */
export function kcalByMeal(entries: DiaryEntry[]): Record<Meal, number> {
  const out: Record<Meal, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
  for (const e of entries) out[e.meal] += portion(e.food.per100, e.grams).kcal;
  return out;
}

/** Jedes Lebensmittel einmal, mit Anzahl der Einträge. Die meisten Kalorien zuerst. */
export function eatenFoods(entries: DiaryEntry[]): EatenFood[] {
  const map = new Map<string, EatenFood>();
  for (const { food, grams } of entries) {
    const f = map.get(food.id) ?? { id: food.id, name: food.name, count: 0, kcal: 0 };
    f.count += 1;
    f.kcal += portion(food.per100, grams).kcal;
    map.set(food.id, f);
  }
  return [...map.values()].sort((a, b) => b.kcal - a.kcal);
}

/** Der Durchschnitt zählt nur Tage mit Einträgen, sonst drücken vergessene Tage den Wert. */
export function weekSummary(diary: DiaryEntry[], start: string) {
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDay(start, i);
    const own = entriesFor(diary, date);
    return { date, sum: total(own), meals: kcalByMeal(own) };
  });
  const end = shiftDay(start, 6);
  const entries = diary.filter((e) => e.date >= start && e.date <= end);
  const loggedDays = new Set(entries.map((e) => e.date)).size;
  const sum = total(entries);
  const n = loggedDays || 1;
  const average: Nutrients = { kcal: sum.kcal / n, protein: sum.protein / n, carbs: sum.carbs / n, fat: sum.fat / n };
  return { days, entries, loggedDays, average };
}

// ---------- Tagesziel ----------
export const BODY_LIMITS = { weightKg: [35, 300], heightCm: [120, 230], age: [16, 100] } as const;
export const OWN_KCAL = { min: 1200, max: 6000 } as const;

export function validBody(b: { [K in keyof Body]: number | null }): b is Body {
  return (Object.keys(BODY_LIMITS) as (keyof Body)[]).every((k) => {
    const v = b[k];
    return v !== null && v >= BODY_LIMITS[k][0] && v <= BODY_LIMITS[k][1];
  });
}

/** Aktivität im Alltag (PAL), angelehnt an die Stufen der DGE. Bewusst am unteren Rand. */
const PAL: Record<Lifestyle, number> = { sitting: 1.4, shift: 1.6, standing: 1.7, heavy: 1.9 };
/** Zuschlag für Sport: bis +0,3 bei 5 Einheiten zu 60 Minuten */
const sportPal = (days: number, minutes: number) => 0.3 * Math.min(1, (days * minutes) / 300);

/** Grundumsatz nach Mifflin-St Jeor. Ohne Angabe zum Geschlecht: Mitte zwischen beiden Formeln. */
export function basalRate(b: Body, sex: Sex) {
  const adj = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  return 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age + adj;
}

const GOAL_KCAL: Record<Goal, number> = { fatloss: -400, muscle: 250, strength: 0, fitness: 0, athletic: 0 };
const PROTEIN_PER_KG: Record<Goal, number> = { fatloss: 1.8, muscle: 1.8, strength: 1.6, athletic: 1.6, fitness: 1.2 };

/** Warum trotz Ziel „Fett verlieren“ nicht weniger Kalorien vorgeschlagen werden */
export type NoDeficit = 'young' | 'lowWeight';
export type Targets = Nutrients & { noDeficit?: NoDeficit };

/** In der Schwangerschaft und nach der Geburt rechnen wir kein Ziel aus. Eintragen geht trotzdem. */
export const canCalculate = (h?: HealthCheck) => !h?.conditions.includes('pregnancy');

const macros = (kcal: number, protein: number): Nutrients => {
  const fat = Math.round((kcal * 0.3) / 9);
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) };
};

export function autoTargets(p: Pick<Profile, 'goal' | 'lifestyle' | 'daysPerWeek' | 'sessionMinutes' | 'sex'>, body: Body): Targets {
  const bmr = basalRate(body, p.sex);
  const need = bmr * (PAL[p.lifestyle] + sportPal(p.daysPerWeek, p.sessionMinutes));
  const h = body.heightCm / 100;
  const bmi = body.weightKg / (h * h);
  let change = GOAL_KCAL[p.goal];
  let noDeficit: NoDeficit | undefined;
  if (change < 0 && body.age < 18) noDeficit = 'young';
  else if (change < 0 && bmi < 20) noDeficit = 'lowWeight';
  if (noDeficit) change = 0;
  // Nie unter den Grundumsatz und nie unter die Untergrenze für eigene Ziele
  const kcal = Math.round(Math.max(need + change, bmr, OWN_KCAL.min) / 10) * 10;
  // Bei hohem Gewicht zählt für Eiweiß das Gewicht bei BMI 30, sonst wird der Wert unrealistisch hoch
  const protein = Math.round(Math.min(body.weightKg, 30 * h * h) * PROTEIN_PER_KG[p.goal]);
  return { ...macros(kcal, protein), ...(noDeficit ? { noDeficit } : {}) };
}

/** Eigenes Ziel: Aufteilung 20 % Eiweiß, 30 % Fett, 50 % Kohlenhydrate */
export const ownTargets = (kcal: number): Targets => macros(kcal, Math.round((kcal * 0.2) / 4));

export function targetsFor(profile: Profile | null, goal: NutritionGoal | null): Targets | null {
  if (!profile || !goal) return null;
  if (goal.mode === 'own') return goal.ownKcal ? ownTargets(goal.ownKcal) : null;
  return goal.body && canCalculate(profile.health) ? autoTargets(profile, goal.body) : null;
}

/** Trinkmenge: Richtwert der DGE für Erwachsene, rund 1,5 Liter am Tag. Bei Sport und Hitze mehr. */
export const WATER_ML = 1500;
