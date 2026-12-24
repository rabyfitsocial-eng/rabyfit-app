/**
 * Barcode bei Open Food Facts nachschlagen (kostenlos, ohne Konto).
 * Übertragen wird nur die Nummer auf der Packung. Datenbank: ODbL, Quelle muss genannt werden.
 */
import { validPer100, type Food, type Nutrients } from './nutrition';

export type LookupResult =
  | { status: 'found'; food: Food }
  /** Produkt bekannt, aber ohne brauchbare Nährwerte */
  | { status: 'incomplete'; name: string }
  | { status: 'missing' }
  | { status: 'offline' };

/** Nur Handelsbarcodes (EAN-8, UPC-A, EAN-13, GTIN-14) mit richtiger Prüfziffer */
export function validBarcode(code: string) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const digits = [...code].map(Number).reverse();
  const sum = digits.slice(1).reduce((a, d, i) => a + d * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === digits[0];
}

/**
 * Produktnummer aus dem gescannten Text. Strichcodes liefern sie direkt. QR-Codes auf Packungen enthalten sie nur,
 * wenn sie nach GS1 aufgebaut sind: als Link (https://id.gs1.org/01/0400…) oder als Text ((01)0400…).
 * Der Link wird nur gelesen, nie geöffnet. Null bei allen anderen QR-Codes, z. B. reiner Werbung.
 */
export function productCode(data: string): string | null {
  const s = data.trim();
  const gtin = /^\d{8}$|^\d{12,14}$/.test(s)
    ? s
    : (/^https?:\/\/[^?#]*\/01\/(\d{8}|\d{12,14})(?=[/?#]|$)/i.exec(s) ?? /^(?:\]Q3)?\(01\)(\d{14})/.exec(s) ?? /^\]Q301(\d{14})/.exec(s))?.[1];
  if (!gtin || !validBarcode(gtin)) return null;
  // GTIN-14 ist mit Nullen aufgefüllt, auf der Packung und in der Datenbank steht die kurze Form
  return gtin.length === 14 ? gtin.replace(/^0{6}(?=\d{8}$)|^0/, '') : gtin;
}

const num = (x: unknown): number | null => {
  const n = typeof x === 'string' && x.trim() ? Number(x) : x;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};
const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

/** Antwort prüfen. Die Daten kommen von Freiwilligen, deshalb wird nichts ungeprüft übernommen. */
export function parseProduct(code: string, json: unknown, lang: 'de' | 'en'): LookupResult {
  const p = (json as { product?: Record<string, unknown> } | null)?.product;
  if (!p || typeof p !== 'object') return { status: 'missing' };
  const brand = str(p.brands).split(',')[0].trim();
  const name = str(p[`product_name_${lang}`]) || str(p.product_name) || brand || code;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const kj = num(n['energy-kj_100g']) ?? num(n.energy_100g);
  const kcal = num(n['energy-kcal_100g']) ?? (kj === null ? null : kj / 4.184);
  const protein = num(n.proteins_100g);
  const carbs = num(n.carbohydrates_100g);
  const fat = num(n.fat_100g);
  if (kcal === null || protein === null || carbs === null || fat === null)
    return { status: 'incomplete', name };
  const per100: Nutrients = { kcal: Math.round(kcal), protein, carbs, fat };
  if (!validPer100(per100)) return { status: 'incomplete', name };
  const serving = num(p.serving_quantity);
  return {
    status: 'found',
    food: {
      id: `off:${code}`,
      name,
      ...(brand && brand !== name ? { brand } : {}),
      source: 'off',
      per100,
      ...(serving && serving >= 1 && serving <= 2000 ? { servingG: Math.round(serving) } : {}),
    },
  };
}

const FIELDS = 'product_name,product_name_de,product_name_en,brands,nutriments,serving_quantity';

export async function lookupBarcode(code: string, lang: 'de' | 'en', agent: string, get: typeof fetch = fetch): Promise<LookupResult> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10000);
  try {
    const res = await get(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, {
      headers: { 'User-Agent': agent },
      signal: stop.signal,
    });
    if (res.status === 404) return { status: 'missing' };
    if (!res.ok) return { status: 'offline' };
    return parseProduct(code, await res.json(), lang);
  } catch {
    return { status: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}
