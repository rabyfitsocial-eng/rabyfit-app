import { HIT_KEYS, HIT_ROWS } from './bodyMapHits';
import type { Figure } from './figure';

export type BodyView = 'front' | 'back';

/** So weit (in Feldern) darf ein Tipp neben dem Muskel liegen. Hilft bei schmalen Flächen und großen Fingern. */
const REACH = 3;

/** Welche Muskelgruppe liegt an dieser Stelle? x und y von 0 bis 1, bezogen auf das ganze Bild. */
export function muscleAt(figure: Figure, view: BodyView, x: number, y: number): string | null {
  const rows = HIT_ROWS[figure][view];
  const col = Math.floor(x * rows[0].length);
  const row = Math.floor(y * rows.length);
  let best: string | null = null;
  let bestDistance = REACH * REACH + 1;
  for (let r = row - REACH; r <= row + REACH; r++) {
    for (let c = col - REACH; c <= col + REACH; c++) {
      const id = HIT_KEYS[rows[r]?.[c] ?? ''];
      const distance = (r - row) ** 2 + (c - col) ** 2;
      if (id && distance < bestDistance) {
        best = id;
        bestDistance = distance;
      }
    }
  }
  return best;
}
