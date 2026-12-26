import { Platform, type TextStyle } from 'react-native';

export type ColorScheme = 'light' | 'dark';

export type Palette = {
  bg: string;
  /** Trainingsband, Auswahlfelder und Eingaben */
  surface: string;
  /** Eine Stufe heller: Vorschaubilder, Regler und Schalter auf einer Fläche */
  raised: string;
  /** Seiten, die von unten hereinkommen */
  sheet: string;
  /** Feine Linie zwischen Zeilen */
  line: string;
  /** Kräftige Linie über jedem Abschnitt */
  rule: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Aktiv oder erledigt */
  accent: string;
  /** Akzent als Textfarbe */
  accentText: string;
  /** Hinweis zur Technik in der Live-Analyse, auf dem Kamerabild gut zu sehen */
  hint: string;
  danger: string;
  /** Bereiche: Fitness, Recovery, Prevention */
  fitness: string;
  recovery: string;
  prevention: string;
  /** Mahlzeiten im Wochendiagramm: Frühstück, Mittag, Abend, Snacks. Unterscheiden sich in der Helligkeit, nicht für Text. */
  meals: readonly [string, string, string, string];
};

/**
 * Farben nach Ramys Vorgabe vom 25.12.2026: Espresso, Creme, dezentes Kupfer und Steingrau. Nichts leuchtet.
 * Kupfer steht nur für „aktiv“ und „erledigt“. Die drei Bereiche sind Abstufungen derselben Palette.
 * Alle Textfarben haben mindestens 4,5 : 1 Kontrast zu ihren Hintergründen.
 */
export const BRAND = { copper: '#B18362', brown: '#1C1511', cream: '#EEE6D6', stone: '#A99D90' } as const;

/** Fläche hinter den Übungsvideos, in Hell und Dunkel gleich: Videos können nicht durchsichtig sein. Siehe tools/mensch/app.py. */
export const STAGE = '#2A201A';

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: BRAND.brown,
    surface: '#2A201A',
    raised: '#3A2D24',
    sheet: '#241B16',
    line: '#3A2F28',
    rule: '#7D7167',
    text: BRAND.cream,
    textMuted: BRAND.stone,
    textFaint: '#968A7E',
    accent: BRAND.copper,
    accentText: BRAND.copper,
    hint: '#D6A27C',
    danger: '#D98C7A',
    fitness: BRAND.copper,
    recovery: BRAND.stone,
    prevention: BRAND.cream,
    meals: [BRAND.cream, BRAND.copper, BRAND.stone, '#7A5B45'],
  },
  light: {
    bg: BRAND.cream,
    surface: '#E2D8C6',
    raised: '#D0C4AF',
    sheet: '#F4EEE2',
    line: '#CBBFAD',
    rule: '#8C7F72',
    text: BRAND.brown,
    textMuted: '#5F544A',
    textFaint: '#695D52',
    accent: '#83532F',
    accentText: '#83532F',
    hint: '#83532F',
    danger: '#9C3A28',
    fitness: '#83532F',
    recovery: '#8C7F72',
    prevention: BRAND.brown,
    meals: [BRAND.brown, '#83532F', '#8C7F72', '#B99A80'],
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 26, xxxl: 48 } as const;

/** Schräge des R-Logos (18,5°) als Breite je Höhe. Knöpfe, Balken und Satz-Striche nutzen sie. */
export const SLANT = 0.3346;

/** Schrift: Archivo (OFL, assets/fonts). Titel und große Zahlen im breiten Schnitt. */
export const fonts = {
  display: 'ArchivoExpanded_700Bold',
  body: 'Archivo_400Regular',
  bodyMedium: 'Archivo_500Medium',
  bodySemi: 'Archivo_600SemiBold',
  bodyBold: 'Archivo_700Bold',
};

export const font = {
  giant: { fontFamily: fonts.display, fontSize: 92, lineHeight: 96, letterSpacing: -4 },
  hero: { fontFamily: fonts.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.5 },
  display: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, letterSpacing: -0.4 },
  h1: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, letterSpacing: -0.3 },
  h2: { fontFamily: fonts.bodySemi, fontSize: 18, lineHeight: 23 },
  h3: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  chip: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 20 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  number: { fontFamily: fonts.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.6 },
  numberSm: { fontFamily: fonts.display, fontSize: 17, lineHeight: 23, letterSpacing: -0.2 },
  button: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 21 },
};

/** Eingabefelder haben eine eigene Linie. Der Browser soll keinen zweiten Rahmen darum zeichnen. */
export const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as TextStyle;
