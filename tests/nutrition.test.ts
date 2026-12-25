import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { EVERYDAY, SERVINGS } from '../src/lib/everydayFoods';
import { buildIndex, normalize, searchFoods, type FoodRow } from '../src/lib/foodSearch';
import { askMeal, exampleMeal, parseMeal } from '../src/lib/mealPhoto';
import {
  autoTargets,
  basalRate,
  canCalculate,
  DIARY_DAYS,
  ownTargets,
  parseAmount,
  putEntry,
  recentFoods,
  weekStartOf,
  weekSummary,
  eatenFoods,
  shiftDay,
  targetsFor,
  total,
  validBody,
  type DiaryEntry,
  type Food,
} from '../src/lib/nutrition';
import { lookupBarcode, parseProduct, productCode, validBarcode } from '../src/lib/openFoodFacts';
import type { Goal, Lifestyle, Profile } from '../src/lib/types';

const food = (id: string, kcal = 100): Food => ({ id, name: id, source: 'own', per100: { kcal, protein: 10, carbs: 5, fat: 2 } });
const entry = (id: string, date: string, f = food('a'), grams = 100): DiaryEntry => ({ id, date, meal: 'lunch', food: f, grams });
const profile = (goal: Goal, lifestyle: Lifestyle = 'sitting') =>
  ({ goal, lifestyle, daysPerWeek: 3, sessionMinutes: 60, sex: 'male' }) as Profile;

test('Summe rechnet mit der Menge', () => {
  const s = total([entry('1', '2026-12-23', food('a', 200), 150), entry('2', '2026-12-23', food('b', 50), 40)]);
  assert.equal(s.kcal, 320);
  assert.equal(s.protein, 19);
});

test('Mengen: Komma und Punkt, kein Unsinn', () => {
  assert.equal(parseAmount('1,5'), 1.5);
  assert.equal(parseAmount(' 80. '), 80);
  for (const bad of ['', '-5', 'abc', '1,2,3', '1e3']) assert.equal(parseAmount(bad), null, bad);
});

test('Tage verschieben über Monat, Jahr und Zeitumstellung', () => {
  assert.equal(shiftDay('2027-01-01', -1), '2026-12-31');
  assert.equal(shiftDay('2026-03-28', 1), '2026-03-29');
  assert.equal(shiftDay('2026-03-29', 1), '2026-03-30');
});

test('Eintrag ändern ersetzt, alte Tage fallen heraus', () => {
  const today = '2026-12-23';
  let d = putEntry([], entry('1', today), today);
  d = putEntry(d, entry('1', today, food('a'), 250), today);
  assert.equal(d.length, 1);
  assert.equal(d[0].grams, 250);
  const old = entry('0', shiftDay(today, -DIARY_DAYS - 1));
  const edge = entry('e', shiftDay(today, -DIARY_DAYS));
  assert.deepEqual(putEntry([old, edge], entry('2', today), today).map((e) => e.id), ['e', '2']);
});

test('Zuletzt gegessen: neueste zuerst, jedes einmal, letzte Menge', () => {
  const d = [entry('1', 'x', food('a'), 10), entry('2', 'x', food('b'), 20), entry('3', 'x', food('a'), 30)];
  assert.deepEqual(recentFoods(d).map((r) => [r.food.id, r.grams]), [['a', 30], ['b', 20]]);
});

test('Tagesziel: nachgerechnetes Beispiel', () => {
  // Mann, 80 kg, 180 cm, 30 Jahre: 800 + 1125 − 150 + 5 = 1780. PAL 1,4 + 0,3 × 180/300 = 1,58
  const b = { weightKg: 80, heightCm: 180, age: 30 };
  assert.equal(basalRate(b, 'male'), 1780);
  assert.equal(autoTargets(profile('fitness'), b).kcal, 2810);
  assert.equal(autoTargets(profile('fatloss'), b).kcal, 2410);
  assert.equal(autoTargets(profile('muscle'), b).kcal, 3060);
});

test('Tagesziel: Makros ergeben die Kalorien, nie unter Grundumsatz oder 1200', () => {
  const lives: Lifestyle[] = ['sitting', 'standing', 'heavy', 'shift'];
  for (const goal of ['muscle', 'fatloss', 'strength', 'fitness', 'athletic'] as Goal[])
    for (const life of lives)
      for (let w = 35; w <= 300; w += 15)
        for (let h = 120; h <= 230; h += 10)
          for (const age of [16, 17, 18, 40, 70, 100])
            for (const sex of ['male', 'female', 'unspecified'] as const) {
              const b = { weightKg: w, heightCm: h, age };
              const t = autoTargets({ ...profile(goal, life), sex }, b);
              assert.ok(t.kcal >= 1200 && t.kcal >= basalRate(b, sex) - 5, JSON.stringify([goal, life, b, t]));
              assert.ok(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) <= 10, JSON.stringify([goal, b, t]));
            }
});

test('Kein Defizit unter 18, bei niedrigem Gewicht, keine Rechnung in der Schwangerschaft', () => {
  const young = { weightKg: 80, heightCm: 175, age: 17 };
  assert.equal(autoTargets(profile('fatloss'), young).noDeficit, 'young');
  assert.equal(autoTargets(profile('fatloss'), young).kcal, autoTargets(profile('fitness'), young).kcal);
  assert.equal(autoTargets(profile('fatloss'), { weightKg: 55, heightCm: 175, age: 30 }).noDeficit, 'lowWeight');
  const health = { redFlags: [], conditions: ['pregnancy' as const], injuries: [], consentAt: 'x' };
  assert.equal(canCalculate(health), false);
  const body = { weightKg: 70, heightCm: 170, age: 30 };
  assert.equal(targetsFor({ ...profile('fitness'), health }, { mode: 'auto', body }), null);
  assert.equal(targetsFor({ ...profile('fitness'), health }, { mode: 'own', ownKcal: 2200 })?.kcal, 2200);
});

test('Eigenes Ziel und Körperdaten prüfen', () => {
  assert.deepEqual(ownTargets(2000), { kcal: 2000, protein: 100, fat: 67, carbs: 249 });
  assert.equal(validBody({ weightKg: 80, heightCm: 180, age: 15 }), false);
  assert.equal(validBody({ weightKg: null, heightCm: 180, age: 30 }), false);
});

const rows: FoodRow[] = [
  ['1', 'Apfelkuchen mit Streuseln', 'Apple crumble cake', 250, 3, 35, 11],
  ['2', 'Apfel roh', 'Apple raw', 54, 0.3, 12, 0.2],
  ['3', 'Müsli mit Apfel', 'Muesli with apple', 350, 9, 60, 7],
  ['4', 'Gouda 45 % Fett', 'Gouda cheese', 356, 24, 0, 29],
];

test('Suche: Umlaute, Reihenfolge, mehrere Wörter', () => {
  const de = buildIndex(rows, 'de');
  const ids = (q: string) => searchFoods(de, q).map((r) => r[0]);
  assert.deepEqual(ids('apfel'), ['2', '3', '1']);
  for (const q of ['Müsli', 'muesli', 'MUSLI']) assert.deepEqual(ids(q), ['3'], q);
  assert.deepEqual(ids('apfel müs'), ['3']);
  assert.deepEqual(ids('x'), []);
  assert.deepEqual(ids('   '), []);
  assert.equal(normalize('Weißkohl, süß-sauer'), 'weisskohl suss saur');
  assert.deepEqual(searchFoods(buildIndex(rows, 'en'), 'cheese').map((r) => r[0]), ['4']);
});

test('Barcode: Prüfziffer', () => {
  for (const ok of ['4006381333931', '3017620422003', '96385074', '036000291452']) assert.ok(validBarcode(ok), ok);
  for (const bad of ['4006381333932', '123', '', 'abcdefgh', '40063813339310']) assert.ok(!validBarcode(bad), bad);
});

test('Open Food Facts: gute, unvollständige und falsche Antworten', () => {
  const n = { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: '57.5', fat_100g: 30.9 };
  const r = parseProduct('1', { product: { product_name: 'Creme', product_name_de: 'Nusscreme', brands: 'A, B', nutriments: n, serving_quantity: '15' } }, 'de');
  assert.deepEqual(r, {
    status: 'found',
    food: { id: 'off:1', name: 'Nusscreme', brand: 'A', source: 'off', per100: { kcal: 539, protein: 6.3, carbs: 57.5, fat: 30.9 }, servingG: 15 },
  });
  const status = (x: unknown) => parseProduct('1', x, 'de').status;
  // Nur Kilojoule angegeben
  assert.equal(status({ product: { nutriments: { ...n, 'energy-kcal_100g': undefined, 'energy-kj_100g': 2255 } } }), 'found');
  assert.equal(status({ product: { nutriments: {} } }), 'incomplete');
  assert.equal(status({ product: { nutriments: { ...n, 'energy-kcal_100g': 5390 } } }), 'incomplete');
  assert.equal(status({ product: { nutriments: { ...n, fat_100g: -1 } } }), 'incomplete');
  for (const x of [null, {}, 'x', { status: 0 }]) assert.equal(status(x), 'missing');
});

test('Open Food Facts: Netzfehler werden nicht als „unbekannt“ ausgegeben', async () => {
  const via = (f: () => Promise<Response>) => lookupBarcode('96385074', 'de', 'T/1', f as typeof fetch).then((r) => r.status);
  assert.equal(await via(() => Promise.reject(new Error('net'))), 'offline');
  assert.equal(await via(async () => new Response('', { status: 503 })), 'offline');
  assert.equal(await via(async () => new Response('<html>', { status: 200 })), 'offline');
  assert.equal(await via(async () => new Response('{}', { status: 404 })), 'missing');
});

const bls = JSON.parse(readFileSync('assets/lebensmittel/bls.json', 'utf8')) as FoodRow[];

test('Mitgelieferte Liste: vollständig und plausibel', () => {
  assert.ok(bls.length > 7000);
  assert.equal(new Set(bls.map((r) => r[0])).size, bls.length);
  for (const [code, de, en, kcal, p, c, f] of bls) {
    assert.ok(code && de && en, code);
    assert.ok([kcal, p, c, f].every((n) => Number.isFinite(n) && n >= 0) && kcal <= 905 && p + c + f <= 105, de);
  }
});

test('Alltagswörter zeigen auf vorhandene Lebensmittel und stehen oben', () => {
  const codes = new Set(bls.map((r) => r[0]));
  const ix = buildIndex(bls, 'de');
  const seen = new Set<string>();
  for (const [words, want] of EVERYDAY) {
    for (const c of want) assert.ok(codes.has(c), c);
    for (const w of words) {
      assert.equal(normalize(w), w, `nicht normalisiert: ${w}`);
      assert.ok(!seen.has(w), `doppelt: ${w}`);
      seen.add(w);
      assert.equal(searchFoods(ix, w)[0]?.[0], want[0], w);
    }
  }
  for (const c of Object.keys(SERVINGS)) assert.ok(codes.has(c), c);
  for (const q of ['Haferflocken', 'Döner', 'Currywurst', 'Pizza', 'Apfel']) assert.ok(searchFoods(ix, q).length, q);
});

test('QR-Codes: Produktnummer nur aus GS1-Codes', () => {
  const ok: [string, string][] = [
    ['4006381333931', '4006381333931'],
    ['https://id.gs1.org/01/04006381333931', '4006381333931'],
    ['https://example.com/de/01/04006381333931/10/ABC?17=270101', '4006381333931'],
    ['https://id.gs1.org/01/00000096385074', '96385074'],
    ['(01)04006381333931(17)270101', '4006381333931'],
    [']Q30104006381333931', '4006381333931'],
  ];
  for (const [text, code] of ok) assert.equal(productCode(text), code, text);
  for (const bad of ['', 'https://example.com', 'https://example.com/?x=/01/04006381333931', 'https://id.gs1.org/01/04006381333932', 'https://id.gs1.org/01/040063813339311', 'WIFI:S:x;;'])
    assert.equal(productCode(bad), null, bad);
});

const rice = { name: ' Reis ', grams: 200.4, kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 };

test('Essensfoto: Antwort der KI wird streng geprüft', () => {
  assert.deepEqual(parseMeal({ items: [rice] }), [
    { food: { id: 'ai:reis', name: 'Reis', source: 'ai', per100: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 } }, grams: 200 },
  ]);
  assert.deepEqual(parseMeal({ items: [] }), []);
  // Ein unbrauchbarer Teil macht die ganze Antwort ungültig, sonst fehlen still Kalorien
  for (const wrong of [{ grams: 0 }, { grams: '200' }, { kcal: 1300 }, { fat: -1 }, { carbs: 103 }, { name: ' ' }, { protein: null }, { kcal: NaN }])
    assert.equal(parseMeal({ items: [rice, { ...rice, ...wrong }] }), null, JSON.stringify(wrong));
  for (const wrong of [null, {}, 'x', { items: 'x' }, { items: [null] }, { items: Array(13).fill(rice) }]) assert.equal(parseMeal(wrong), null);
  for (const l of ['de', 'en'] as const) assert.ok(exampleMeal(l).every((x) => x.grams > 0 && x.food.per100.kcal > 0));
});

test('Essensfoto: Absagen und Netzfehler', async () => {
  let sent: Record<string, unknown> = {};
  const via = (reply: { data?: unknown; error?: unknown }) =>
    askMeal(
      { functions: { invoke: async (_n, o) => ((sent = o.body), { data: null, error: null, ...reply }) } },
      { base64: '/9j/x', note: ` ${'n'.repeat(300)}`, lang: 'de' },
    ).then((r) => r.status);
  const http = (status: number, body: unknown = {}) => ({ error: { context: new Response(JSON.stringify(body), { status }) } });
  assert.equal(await via({ data: { items: [rice] } }), 'found');
  assert.equal((sent.note as string).length, 200);
  assert.equal(await via({ data: { items: [] } }), 'nothing');
  assert.equal(await via({ data: { items: [{}] } }), 'busy');
  assert.equal(await via(http(401)), 'signin');
  assert.equal(await via(http(429, { error: 'daily_limit' })), 'limit');
  assert.equal(await via(http(429, { error: 'rate_limited' })), 'busy');
  assert.equal(await via(http(502)), 'busy');
  assert.equal(await via({ error: new Error('net') }), 'offline');
});

test('Woche: Montag als Anfang, Mahlzeiten, Durchschnitt nur aus Tagen mit Einträgen', () => {
  for (const d of ['2026-12-28', '2026-12-31', '2027-01-03']) assert.equal(weekStartOf(d), '2026-12-28', d);
  assert.equal(weekStartOf('2027-01-04'), '2027-01-04');
  const food = (id: string, kcal: number) => ({ id, name: id, source: 'own' as const, per100: { kcal, protein: 10, carbs: 0, fat: 0 } });
  const e = (id: string, date: string, meal: 'breakfast' | 'dinner', f: string, kcal: number, grams: number) => ({ id, date, meal, food: food(f, kcal), grams });
  const diary = [
    e('0', '2026-12-27', 'dinner', 'vorher', 999, 100),
    e('1', '2026-12-28', 'breakfast', 'apfel', 50, 200),
    e('2', '2026-12-28', 'dinner', 'nudeln', 150, 200),
    e('3', '2027-01-03', 'dinner', 'apfel', 50, 100),
    e('4', '2027-01-04', 'dinner', 'danach', 999, 100),
  ];
  const w = weekSummary(diary, '2026-12-28');
  assert.deepEqual(w.days.map((d) => d.sum.kcal), [400, 0, 0, 0, 0, 0, 50]);
  assert.deepEqual(w.days[0].meals, { breakfast: 100, lunch: 0, dinner: 300, snack: 0 });
  assert.equal(w.loggedDays, 2);
  assert.equal(w.average.kcal, 225);
  assert.equal(w.average.protein, 25);
  assert.deepEqual(eatenFoods(w.entries).map((f) => [f.id, f.count, f.kcal]), [['nudeln', 1, 300], ['apfel', 2, 150]]);
  const none = weekSummary([], '2026-12-28');
  assert.equal(none.loggedDays, 0);
  assert.equal(none.average.kcal, 0);
});
