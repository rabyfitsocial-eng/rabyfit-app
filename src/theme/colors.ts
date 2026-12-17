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
};

/**
 * RABYFIT-Markenfarben (Ramy, 17.12.2026): Orange #FF6A1A, Dunkelbraun #24150E, Creme #FBF1E2.
 * Bereichsfarben bleiben: Fitness Orange, Recovery Türkis, Health & Prevention Violett. Kein Neongrün.
 * Alle Textfarben haben mindestens 4,5 : 1 Kontrast zu ihren Hintergründen.
 */
export const BRAND = { orange: '#FF6A1A', brown: '#24150E', cream: '#FBF1E2' } as const;

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: BRAND.brown,
    surface: '#301D13',
    surfaceAlt: '#3B251A',
    line: '#4A3123',
    border: '#4A3123',
    text: BRAND.cream,
    textMuted: '#D4C3AF',
    textFaint: '#B09A85',
    accent: BRAND.orange,
    onAccent: BRAND.brown,
    accentText: '#FF8A47',
    accentSoft: 'rgba(255,106,26,0.16)',
    danger: '#FF7A6B',
    success: '#2FD3B6',
    fitness: BRAND.orange,
    recovery: '#2FD3B6',
    prevention: '#A796FF',
    fitnessSoft: 'rgba(255,106,26,0.16)',
    recoverySoft: 'rgba(47,211,182,0.14)',
    preventionSoft: 'rgba(167,150,255,0.16)',
  },
  light: {
    bg: BRAND.cream,
    surface: '#FFFFFF',
    surfaceAlt: '#F3E6D3',
    line: '#E6D5BF',
    border: '#E6D5BF',
    text: BRAND.brown,
    textMuted: '#5E4A3B',
    textFaint: '#735E4D',
    accent: '#B8470E',
    onAccent: '#FFFFFF',
    accentText: '#A63F0A',
    accentSoft: 'rgba(255,106,26,0.12)',
    danger: '#C7362B',
    success: '#08705F',
    fitness: '#B8470E',
    recovery: '#08705F',
    prevention: '#5B46D6',
    fitnessSoft: 'rgba(255,106,26,0.12)',
    recoverySoft: 'rgba(8,112,95,0.10)',
    preventionSoft: 'rgba(91,70,214,0.10)',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

/**
 * Schrift: nur Inter, wenig Großbuchstaben (Design v2).
 * Größen: Titel 34, Abschnitt 20, Karte 17, Text 16, Label 13. Mindestgröße 12.
 */
export const fonts = {
  display: 'Inter_800ExtraBold',
  displayBold: 'Inter_700Bold',
  displaySemi: 'Inter_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
};

export const font = {
  hero: { fontFamily: fonts.display, fontSize: 48, lineHeight: 52, letterSpacing: -1.2 },
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  h1: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  h2: { fontFamily: fonts.bodyBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 23, letterSpacing: -0.2 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  number: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.8, fontVariant: ['tabular-nums' as const] },
  numberSm: { fontFamily: fonts.bodyBold, fontSize: 22, lineHeight: 26, letterSpacing: -0.3, fontVariant: ['tabular-nums' as const] },
  button: { fontFamily: fonts.bodyBold, fontSize: 17, letterSpacing: -0.1 },
};
