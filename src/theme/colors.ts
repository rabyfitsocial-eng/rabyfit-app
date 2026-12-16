export type ColorScheme = 'light' | 'dark';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  /** Neon-Lime: Flächen und Buttons */
  accent: string;
  /** Text/Icons auf Akzentflächen */
  onAccent: string;
  /** Akzent als Textfarbe (im Light Mode dunkler für Kontrast) */
  accentText: string;
  danger: string;
  success: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: '#121416',
    surface: '#1C1F23',
    surfaceAlt: '#262A2F',
    border: '#2E3338',
    text: '#F2F4F5',
    textMuted: '#9AA3AB',
    accent: '#C6FF3D',
    onAccent: '#0E1100',
    accentText: '#C6FF3D',
    danger: '#FF6B6B',
    success: '#7CE38B',
  },
  light: {
    bg: '#F4F5F2',
    surface: '#FFFFFF',
    surfaceAlt: '#ECEEE9',
    border: '#DCDFD8',
    text: '#121416',
    textMuted: '#5B636B',
    accent: '#C6FF3D',
    onAccent: '#0E1100',
    accentText: '#4A7300',
    danger: '#D93B3B',
    success: '#2E8B3E',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;
export const font = {
  h1: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '800' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  small: { fontSize: 13, fontWeight: '500' as const },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 0.8, textTransform: 'uppercase' as const },
};
