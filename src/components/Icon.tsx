import Svg, { Path } from 'react-native-svg';

import { useApp } from '@/state/AppState';

/** Eigene Zeichen: eine Strichstärke, kantige Ecken wie im Monogramm. Feld 24 × 24. */
const PATHS = {
  today: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z',
  training: 'M2.5 12h2M19.5 12h2M8.5 12h7M4.5 8.5h1.7v7H4.5zM17.8 8.5h1.7v7h-1.7zM6.2 6h2.3v12H6.2zM15.5 6h2.3v12h-2.3z',
  food: 'M6 3v5.5c0 1.6 1 2.5 2.3 2.5s2.2-.9 2.2-2.5V3M8.3 3v18M17 21v-7h-2.5V8c0-3 1-5 2.5-5z',
  pulse: 'M3 12.5h4l2.2-6 4 11.5 2.6-7 1.2 1.5h4',
  progress: 'M4 20v-6h3.2v6zM10.4 20V9.5h3.2V20zM16.8 20V4H20v16z',
  vision: 'M3 8V3.5h4.5M16.5 3.5H21V8M21 16v4.5h-4.5M7.5 20.5H3V16M12 6.6v.1M12 9.5v4M8.5 10.5h7M12 13.5 9.5 18M12 13.5l2.5 4.5',
  camera: 'M3 7.5h4L8.8 5h6.4L17 7.5h4V19H3zM12 9.8a3.3 3.3 0 1 0 .01 0z',
  play: 'M7 4.5v15L19 12z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 .01 0zM12 7.5V12l3 2',
  list: 'M4 6.5h16M4 12h16M4 17.5h10',
  forward: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  search: 'M10.5 4a6.5 6.5 0 1 0 .01 0zM15.5 15.5 20 20',
  check: 'M5 12.5l4.5 4.5L19 7',
  swap: 'M4 8.5h14l-3.5-3.5M20 15.5H6L9.5 19',
  barcode: 'M4 5v14M7.5 5v14M10.5 5v10M14 5v14M17 5v10M20 5v14',
  muscle: 'M4 18.5c0-6 1.5-10 4-13l4 1-1 3.5-2-.5c-.3 1.5-.2 2.5 0 3.5 1.8-2 6-2.5 8.5-.3 2.6 2.3 2 6-1 7.3-3.5 1.3-8.5.5-12.5-1.5z',
  barbell: 'M2.5 12h19M6 7v10M18 7v10M8.8 5v14M15.2 5v14',
  flame: 'M12 3c.5 3.5 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.3-4 2.3-5 .4 1.3 1 2 1.7 2.2C10 8.5 10.5 5.5 12 3z',
  heart: 'M12 20 4.5 12.5a4.6 4.6 0 0 1 7.5-5.2 4.6 4.6 0 0 1 7.5 5.2z',
  bolt: 'M13.5 3 6 13.5h5L10 21l8-11h-5.5z',
  sit: 'M7 4v9h8v7M7 13v7M17.5 13H15M11 4.5v4h4',
  stand: 'M12 3.5v.1M12 7v7M8.5 9.5 12 7l3.5 2.5M12 14l-2.5 6.5M12 14l2.5 6.5',
  heavy: 'M4 20V9l8-5 8 5v11M8 20v-6h8v6M8 17h8',
  moon: 'M19.5 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9.5 10z',
  team: 'M12 3.5a8.5 8.5 0 1 0 .01 0zM12 8l3.6 2.6-1.4 4.3H9.8l-1.4-4.3z',
  combat: 'M6 10V6.5C6 5 7 4 8.5 4h6C17 4 19 6 19 8.5V13l-2 3v4H8v-4l-2-3zM6 11h5',
  run: 'M15 4v.1M13.5 8 9 9.5 7 13M13.5 8l-2 6 4 2.5V21M11.5 14 9 17.5 5 18M13.5 8l2.5 3h3',
  none: 'M12 3.5a8.5 8.5 0 1 0 .01 0zM6 6l12 12',
  gym: 'M4 20V5h16v15M8 20V9h8v11M8 14h8',
  home: 'M4 10.5 12 4l8 6.5V20H4z',
  outdoor: 'M12 3 6 11h3l-4 6h14l-4-6h3zM12 17v4',
  lock: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
  phone: 'M7 3h10v18H7zM11 18h2',
  trash: 'M5 7h14M9.5 7V4h5v3M7 7l1 13h8l1-13',
  drop: 'M12 3.5 17.5 12a6.3 6.3 0 1 1-11 0z',
  pullup: 'M3 5h18M7 5v5M17 5v5M9 13v-3M15 13v-3M9 13c0 5 6 5 6 0M12 17v4',
  band: 'M5 8c5-5 9 5 14 0v8c-5 5-9-5-14 0z',
  kettlebell: 'M8.5 10 9.5 4h5l1 6M12 9a6 6 0 1 0 .01 0z',
  person: 'M12 4a3.7 3.7 0 1 0 .01 0zM5 20.5c0-4 3-6.5 7-6.5s7 2.5 7 6.5',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
} as const;

export type Glyph = keyof typeof PATHS;

export function Icon({ name, size = 24, color }: { name: Glyph; size?: number; color?: string }) {
  const { colors } = useApp();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={PATHS[name]} fill="none" stroke={color ?? colors.text} strokeWidth={1.7} strokeLinejoin="miter" strokeLinecap="square" />
    </Svg>
  );
}
