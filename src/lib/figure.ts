/**
 * Trainingsfigur: MO und NIA zeigen dieselben Übungen. Die Wahl ändert nur Bilder und Videos, nie den Plan,
 * und wird nicht aus dem Geschlecht abgeleitet.
 */
export type Figure = 'mo' | 'nia';
export const FIGURE_IDS: Figure[] = ['mo', 'nia'];
export const FIGURE_NAMES: Record<Figure, string> = { mo: 'MO', nia: 'NIA' };
/** Gilt, solange niemand gewählt hat */
export const DEFAULT_FIGURE: Figure = 'mo';
