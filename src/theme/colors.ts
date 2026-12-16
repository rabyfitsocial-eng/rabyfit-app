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
  /** Neon-Lime: nur für Hauptaktionen und Schlüsselwerte */
  accent: string;
  onAccent: string;
  /** Akzent als Textfarbe (im Light Mode dunkler für Kontrast) */
  accentText: string;
  /** Sehr dezente Akzentfläche */
  accentSoft: string;
  danger: string;
  success: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: '#0B0C0D',
    surface: '#141618',
    surfaceAlt: '#1C1F22',
    line: '#24282C',
    border: '#24282C',
    text: '#F4F5F1',
    textMuted: '#8C9298',
    textFaint: '#50565C',
    accent: '#C6FF3D',
    onAccent: '#0B0C0D',
    accentText: '#C6FF3D',
    accentSoft: 'rgba(198,255,61,0.10)',
    danger: '#FF6B5E',
    success: '#C6FF3D',
  },
  light: {
    bg: '#F3F3EF',
    surface: '#FFFFFF',
    surfaceAlt: '#EAEAE5',
    line: '#E0E0DA',
    border: '#E0E0DA',
    text: '#0B0C0D',
    textMuted: '#5E646A',
    textFaint: '#A3A8AC',
    accent: '#C6FF3D',
    onAccent: '#0B0C0D',
    accentText: '#3F6300',
    accentSoft: 'rgba(120,170,0,0.12)',
    danger: '#D63A2F',
    success: '#3F6300',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

/** Schriften: Barlow Condensed für Headlines/Zahlen (sportlich), Inter für Text. */
export const fonts = {
  display: 'BarlowCondensed_800ExtraBold',
  displayBold: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
};

export const font = {
  hero: { fontFamily: fonts.display, fontSize: 56, lineHeight: 54, textTransform: 'uppercase' as const, letterSpacing: -0.5 },
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 40, textTransform: 'uppercase' as const },
  h1: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 34, textTransform: 'uppercase' as const, letterSpacing: 0.2 },
  h2: { fontFamily: fonts.bodyBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' as const },
  number: { fontFamily: fonts.displayBold, fontSize: 34, lineHeight: 36 },
  numberSm: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 24 },
  button: { fontFamily: fonts.displayBold, fontSize: 18, letterSpacing: 1, textTransform: 'uppercase' as const },
};
