import { Platform, type TextStyle } from 'react-native';

export type ColorScheme = 'light' | 'dark';

export type Palette = {
  bg: string;
  /** Nur für Bildflächen und Diagramme, nicht als Kachel hinter Text */
  surface: string;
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

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: BRAND.brown,
    surface: '#2A211B',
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

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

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
  giant: { fontFamily: fonts.display, fontSize: 112, lineHeight: 116, letterSpacing: -5 },
  hero: { fontFamily: fonts.display, fontSize: 42, lineHeight: 43, letterSpacing: -1.2 },
  display: { fontFamily: fonts.display, fontSize: 30, lineHeight: 33, letterSpacing: -0.8 },
  h1: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
  h2: { fontFamily: fonts.bodyBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  h3: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  chip: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 21 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19 },
  number: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -1 },
  numberSm: { fontFamily: fonts.bodyBold, fontSize: 21, lineHeight: 26 },
  button: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22 },
};

/** Eingabefelder haben eine eigene Linie. Der Browser soll keinen zweiten Rahmen darum zeichnen. */
export const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as TextStyle;
