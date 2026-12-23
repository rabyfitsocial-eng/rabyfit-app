/**
 * Der BLS nennt Dinge fachlich („Teigwaren eifrei, gekocht“). Wer „Nudeln“ tippt, soll trotzdem zuerst
 * das Naheliegende sehen. Links: was man tippt (deutsch oder englisch), rechts: BLS-Schlüssel, bestes zuerst.
 */
// Schreibweise wie nach normalize() in foodSearch.ts (ä → a, oe → o, ß → ss)
const WORDS: [string[], string[]][] = [
  [['ei', 'eier', 'huhnerei', 'egg', 'eggs'], ['E111100', 'E113100']],
  [['brot', 'bread'], ['B271000', 'B311000', 'B881100', 'B314000']],
  [['mischbrot'], ['B271000']],
  [['toast', 'toastbrot'], ['B314000', 'B314100']],
  [['brotchen', 'semmel', 'roll'], ['B511000', 'B591000', 'B526000']],
  [['knackebrot', 'crispbread'], ['B6A2100', 'B6A4000']],
  [['nudeln', 'nudeln gekocht', 'spaghetti', 'pasta', 'penne', 'noodles'], ['E401032', 'E500032', 'E432032']],
  [['reis', 'reis gekocht', 'rice'], ['X820162', 'C351032', 'C359032']],
  [['kartoffel', 'kartoffeln', 'potato', 'potatos'], ['X610042', 'X6A1010']],
  [['susskartoffel', 'sweet potato'], ['K420132']],
  [['hahnchen', 'huhn', 'hahnchenbrust', 'huhnchen', 'chicken'], ['V416182', 'V416100']],
  [['pute', 'putenbrust', 'turkey'], ['V486182', 'Y583212']],
  [['hackfleisch', 'hack', 'mince'], ['U010100', 'U020100', 'U010142']],
  [['kase', 'cheese'], ['M401600', 'M304600', 'M032100', 'M012200']],
  [['frischkase', 'cream cheese'], ['M710800', 'M711100']],
  [['huttenkase', 'cottage cheese'], ['M711100', 'M711300']],
  [['milch', 'milk'], ['M111200', 'M111300', 'C660000']],
  [['hafermilch', 'oat milk'], ['C660000', 'C660200']],
  [['mandelmilch', 'almond milk'], ['H800000', 'H800100']],
  [['sojamilch', 'soy milk'], ['H841100']],
  [['joghurt', 'naturjoghurt', 'yogurt'], ['M141300', 'M141200', 'M241300']],
  [['quark', 'magerquark'], ['M713100', 'M713300', 'M713500']],
  [['butter'], ['Q611000', 'Q6A4000']],
  [['musli', 'granola'], ['C512600', 'C514200', 'X0A3000']],
  [['bier', 'beer', 'pils'], ['P163000', 'P161000', 'P151100']],
  [['weizen', 'weissbier', 'hefeweizen'], ['P151100', 'P151110']],
  [['wein', 'wine'], ['P2A3000', 'P210000']],
  [['cola'], ['N330000']],
  [['wasser', 'water'], ['N120000']],
  [['saft', 'juice'], ['F603600']],
  [['eis', 'ice cream'], ['S241000', 'S242000', 'S243000']],
  [['schokolade', 'chocolate'], ['S530000', 'S570000', 'S580000']],
  [['nutella', 'nusscreme', 'schokocreme'], ['S145000']],
  [['marmelade', 'konfiture', 'jam'], ['S132000', 'S132100']],
  [['ketchup'], ['R141100']],
  [['brezel', 'laugenbrezel', 'pretzel'], ['B723000', 'B723100']],
  [['paprika', 'pepper'], ['G543100', 'G542100', 'G541100']],
  [['nusse', 'nuts'], ['H120100', 'H210100', 'H170100', 'H110600']],
  [['mandeln', 'almonds'], ['H210100']],
  [['raucherlachs', 'smoked salmon'], ['T410600']],
];

const BY_WORD = new Map(WORDS.flatMap(([words, codes]) => words.map((w) => [w, codes] as const)));
export const everydayCodes = (normalizedQuery: string): string[] => BY_WORD.get(normalizedQuery) ?? [];
export const EVERYDAY = WORDS;

/** Übliche Mengen in Gramm, gerundete Richtwerte (Stück, Scheibe, Glas). Vorläufig, nicht aus dem BLS. */
export const SERVINGS: Record<string, number> = {
  E111100: 55, // 1 Ei Größe M ohne Schale
  E113100: 35,
  B271000: 50, // 1 Scheibe
  B311000: 40,
  B881100: 50,
  B314000: 25,
  B511000: 50, // 1 Stück
  B591000: 60,
  B526000: 60,
  B6A2100: 10,
  E401032: 250, // 1 Teller
  E500032: 250,
  X820162: 180,
  X610042: 200,
  M111200: 200, // 1 Glas
  M111300: 200,
  C660000: 200,
  M141300: 150,
  M713100: 250,
  M401600: 30, // 1 Scheibe
  Q611000: 10,
  F110100: 130,
  F503100: 120,
  B723000: 80,
  C133000: 50,
  S145000: 20,
  S132000: 20,
  H120100: 30,
  H210100: 30,
  H170100: 30,
  P163000: 500,
  P151100: 500,
  P2A3000: 200,
  P210000: 200,
  N330000: 330,
};
