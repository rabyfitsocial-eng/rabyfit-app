/** Suche in der mitgelieferten Lebensmittelliste. Läuft komplett auf dem Handy. */
import { everydayCodes, SERVINGS } from './everydayFoods';
import type { Food } from './nutrition';

/** Eine Zeile der Liste: Schlüssel, Name deutsch, Name englisch, dann je 100 g kcal, Eiweiß, Kohlenhydrate, Fett */
export type FoodRow = [string, string, string, number, number, number, number];
type Lang = 'de' | 'en';

/** Umlaute und Akzente vereinheitlichen, damit „Muesli“, „Müsli“ und „musli“ dasselbe finden */
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/ä|ae/g, 'a')
    .replace(/ö|oe/g, 'o')
    .replace(/ü|ue/g, 'u')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();
}

export const toFood = (r: FoodRow, lang: Lang): Food => ({
  id: `bls:${r[0]}`,
  name: (lang === 'en' && r[2]) || r[1],
  source: 'bls',
  per100: { kcal: r[3], protein: r[4], carbs: r[5], fat: r[6] },
  ...(SERVINGS[r[0]] ? { servingG: SERVINGS[r[0]] } : {}),
});

export type FoodIndex = { row: FoodRow; name: string; words: string[]; /** Ohne Leerzeichen: „Haferflocken“ findet „Hafer Flocken“ */ joined: string }[];

export function buildIndex(rows: FoodRow[], lang: Lang): FoodIndex {
  return rows.map((row) => {
    const name = normalize((lang === 'en' && row[2]) || row[1]);
    return { row, name, words: name.split(' '), joined: name.replace(/ /g, '') };
  });
}

/**
 * Jedes Wort der Suche muss vorkommen. Reihenfolge: ganzes Wort vor Wortanfang vor Wortteil,
 * Treffer am Anfang des Namens vor späteren, kurze Namen vor langen. Alltagswörter siehe everydayFoods.ts.
 */
export function searchFoods(index: FoodIndex, query: string, limit = 40): FoodRow[] {
  const wanted = normalize(query);
  const first = everydayCodes(wanted);
  const terms = wanted.split(' ').filter(Boolean);
  if (!terms.length || terms.join('').length < 2) return [];
  const hits: { row: FoodRow; score: number }[] = [];
  outer: for (const { row, name, words, joined } of index) {
    const everyday = first.indexOf(row[0]);
    if (everyday >= 0) {
      hits.push({ row, score: everyday - 1000 });
      continue;
    }
    let score = name.length / 10;
    for (const term of terms) {
      if (!name.includes(term)) {
        if (!joined.includes(term)) continue outer;
        score += joined.startsWith(term) ? 1 : 25;
        continue;
      }
      const exact = words.indexOf(term);
      const start = exact >= 0 ? exact : words.findIndex((w) => w.startsWith(term));
      score += exact >= 0 ? 0 : start >= 0 ? 10 : 25;
      if (start >= 0) score += Math.min(start, 5) * 3;
    }
    hits.push({ row, score });
  }
  return hits
    .sort((a, b) => a.score - b.score || a.row[1].localeCompare(b.row[1]))
    .slice(0, limit)
    .map((h) => h.row);
}
