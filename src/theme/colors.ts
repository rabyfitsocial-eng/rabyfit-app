export type ColorScheme = 'light' | 'dark';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  /** Haarlinien und Trenner */
  line: string;
  /** Rückwärtskompatibel: entspricht line */
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Hauptaktion. Entspricht der Fitness-Farbe (Orange). */
  accent: string;
  onAccent: string;
  /** Akzent als Textfarbe (im Light Mode dunkler für Kontrast) */
  accentText: string;
  /** Sehr dezente Akzentfläche */
  accentSoft: string;
  danger: string;
  success: string;
  /** Bereichsfarben: Fitness, Recovery, Health & Prevention */
  fitness: string;
  recovery: string;
  prevention: string;
  fitnessSoft: string;
  recoverySoft: string;
  preventionSoft: string;
  /** Mahlzeiten im Wochendiagramm: Frühstück, Mittag, Abend, Snacks. Auch bei Farbsehschwäche unterscheidbar (geprüft), nicht für Text. */
  meals: readonly [string, string, string, string];
};

/**
 * Stil B „Bronze“ (Ramy, 22.12.2026): fast schwarzes Braun, Creme und Kupfer. Keine Leuchtfarben.
 * Die drei Bereiche unterscheiden sich gedämpft: Fitness Kupfer, Recovery Salbei, Prevention Sand.
 * Alle Textfarben haben mindestens 4,5 : 1 Kontrast zu ihren Hintergründen.
 */
export const BRAND = { copper: '#C9743C', brown: '#17100C', cream: '#EFE6D8' } as const;

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: BRAND.brown,
    surface: '#211812',
    surfaceAlt: '#2B2019',
    line: '#3B2E25',
    border: '#3B2E25',
    text: BRAND.cream,
    textMuted: '#C3B4A1',
    textFaint: '#A08F7D',
    accent: BRAND.copper,
    onAccent: BRAND.brown,
    accentText: '#D98A55',
    accentSoft: 'rgba(201,116,60,0.18)',
    danger: '#E58371',
    success: '#A3AE8E',
    fitness: BRAND.copper,
    recovery: '#A3AE8E',
    prevention: '#D6BF98',
    fitnessSoft: 'rgba(201,116,60,0.18)',
    recoverySoft: 'rgba(163,174,142,0.16)',
    preventionSoft: 'rgba(214,191,152,0.16)',
    meals: ['#806202', BRAND.copper, '#0F8D75', '#B87DC1'],
  },
  light: {
    bg: BRAND.cream,
    surface: '#E7DCCB',
    surfaceAlt: '#DED1BD',
    line: '#CDBDA7',
    border: '#CDBDA7',
    text: BRAND.brown,
    textMuted: '#55463A',
    textFaint: '#66574A',
    accent: '#98481B',
    onAccent: '#FFF8EE',
    accentText: '#8A3F15',
    accentSoft: 'rgba(152,72,27,0.14)',
    danger: '#A5301F',
    success: '#4C5A38',
    fitness: '#98481B',
    recovery: '#5A6845',
    prevention: '#7D6238',
    fitnessSoft: 'rgba(152,72,27,0.14)',
    recoverySoft: 'rgba(90,104,69,0.16)',
    preventionSoft: 'rgba(125,98,56,0.16)',
    meals: ['#9E8218', '#98481B', '#1C7D56', '#7A5592'],
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
/** Kanten statt runder Kacheln. Nur echte Kreise (Knöpfe mit Symbol) nutzen `pill`. */
export const radius = { sm: 2, md: 2, lg: 2, pill: 999 } as const;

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
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19 },
  number: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -1 },
  numberSm: { fontFamily: fonts.bodyBold, fontSize: 21, lineHeight: 26 },
  button: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22 },
};
