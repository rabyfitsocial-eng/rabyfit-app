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
 * RABYFIT Design v2 (17.12.2026): dunkle Oberfläche, drei Bereichsfarben.
 * Alle Textfarben haben mindestens 4,5 : 1 Kontrast zum Hintergrund.
 */
export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: '#0B0D0F',
    surface: '#15181B',
    surfaceAlt: '#1E2226',
    line: '#272C31',
    border: '#272C31',
    text: '#F5F3EF',
    textMuted: '#B3B9BF',
    textFaint: '#8A9198',
    accent: '#FF6B2C',
    onAccent: '#1B0B03',
    accentText: '#FF7A40',
    accentSoft: 'rgba(255,107,44,0.14)',
    danger: '#FF6B5E',
    success: '#2FD3B6',
    fitness: '#FF6B2C',
    recovery: '#2FD3B6',
    prevention: '#9583FF',
    fitnessSoft: 'rgba(255,107,44,0.14)',
    recoverySoft: 'rgba(47,211,182,0.14)',
    preventionSoft: 'rgba(149,131,255,0.16)',
  },
  light: {
    bg: '#F4F2EE',
    surface: '#FFFFFF',
    surfaceAlt: '#EBE8E3',
    line: '#DEDAD3',
    border: '#DEDAD3',
    text: '#111315',
    textMuted: '#50565C',
    textFaint: '#62686E',
    accent: '#C2470F',
    onAccent: '#FFFFFF',
    accentText: '#B23F0C',
    accentSoft: 'rgba(232,85,26,0.10)',
    danger: '#C7362B',
    success: '#0A7A68',
    fitness: '#C94812',
    recovery: '#0A7A68',
    prevention: '#5B46D6',
    fitnessSoft: 'rgba(232,85,26,0.10)',
    recoverySoft: 'rgba(10,122,104,0.10)',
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
