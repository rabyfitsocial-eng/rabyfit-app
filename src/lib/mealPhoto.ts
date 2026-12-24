/**
 * Essen auf einem Foto schätzen lassen. Die KI läuft auf dem Server (supabase/functions/meal-photo),
 * hier wird nur gefragt und die Antwort geprüft. Ohne React, damit alles testbar ist.
 */
import { normalize } from './foodSearch';
import { validPer100, type Food, type Nutrients } from './nutrition';

export type MealItem = { food: Food; grams: number };
export type MealResult =
  | { status: 'found'; items: MealItem[] }
  /** Kein Essen auf dem Foto erkannt */
  | { status: 'nothing' }
  | { status: 'signin' | 'limit' | 'busy' | 'offline' };

export const MAX_ITEMS = 12;
export const NOTE_LENGTH = 200;
/** Längere Kante des gesendeten Fotos. Größer kostet mehr und bringt beim Schätzen kaum etwas. */
export const PHOTO_EDGE = 1024;

const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null);

export function aiFood(name: string, per100: Nutrients): Food {
  return { id: `ai:${normalize(name)}`, name, source: 'ai', per100 };
}

/** Antwort prüfen. Null, wenn sie nicht zu gebrauchen ist: lieber neu fragen als Lücken in der Mahlzeit. */
export function parseMeal(json: unknown): MealItem[] | null {
  const list = (json as { items?: unknown } | null)?.items;
  if (!Array.isArray(list) || list.length > MAX_ITEMS) return null;
  const out: MealItem[] = [];
  for (const x of list as (Record<string, unknown> | null)[]) {
    const name = typeof x?.name === 'string' ? x.name.trim().slice(0, 80) : '';
    const [grams, kcal, protein, carbs, fat] = [x?.grams, x?.kcal, x?.protein, x?.carbs, x?.fat].map(num);
    if (!name || grams === null || kcal === null || protein === null || carbs === null || fat === null) return null;
    const per100 = { kcal: Math.round(kcal), protein, carbs, fat };
    if (grams < 1 || grams > 5000 || !validPer100(per100)) return null;
    out.push({ food: aiFood(name, per100), grams: Math.round(grams) });
  }
  return out;
}

/** Der Teil von Supabase, der hier gebraucht wird */
type Client = {
  functions: { invoke: (name: string, options: { body: Record<string, unknown> }) => Promise<{ data: unknown; error: unknown }> };
};

export async function askMeal(client: Client, photo: { base64: string; note: string; lang: 'de' | 'en' }): Promise<MealResult> {
  try {
    const { data, error } = await client.functions.invoke('meal-photo', {
      body: { image: photo.base64, note: photo.note.trim().slice(0, NOTE_LENGTH), lang: photo.lang },
    });
    if (error) {
      // Bei einer Absage des Servers hängt die Antwort am Fehler, bei Netzfehlern nicht
      const res = (error as { context?: { status?: number; json?: () => Promise<unknown> } }).context;
      if (typeof res?.status !== 'number') return { status: 'offline' };
      if (res.status === 401) return { status: 'signin' };
      const body = res.status === 429 ? ((await res.json?.().catch(() => null)) as { error?: string } | null) : null;
      return { status: body?.error === 'daily_limit' ? 'limit' : 'busy' };
    }
    const items = parseMeal(data);
    if (!items) return { status: 'busy' };
    return items.length ? { status: 'found', items } : { status: 'nothing' };
  } catch {
    return { status: 'offline' };
  }
}

/** Feste Beispielmahlzeit, solange die KI nicht verbunden ist. Wird als Beispiel gekennzeichnet und nie gespeichert. */
export function exampleMeal(lang: 'de' | 'en'): MealItem[] {
  const de = lang === 'de';
  return [
    { food: aiFood(de ? 'Hähnchenbrust, gebraten' : 'Chicken breast, fried', { kcal: 165, protein: 30, carbs: 0, fat: 5 }), grams: 150 },
    { food: aiFood(de ? 'Reis, gekocht' : 'Rice, cooked', { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }), grams: 200 },
    { food: aiFood(de ? 'Brokkoli, gekocht' : 'Broccoli, cooked', { kcal: 30, protein: 3, carbs: 3, fat: 0.4 }), grams: 120 },
  ];
}
