/** Lädt die große Lebensmittelliste erst, wenn wirklich gesucht wird. */
import { buildIndex, type FoodIndex, type FoodRow } from './foodSearch';

const cache: { de?: FoodIndex; en?: FoodIndex } = {};

export function foodIndex(lang: 'de' | 'en'): FoodIndex {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (cache[lang] ??= buildIndex(require('../../assets/lebensmittel/bls.json') as FoodRow[], lang));
}
