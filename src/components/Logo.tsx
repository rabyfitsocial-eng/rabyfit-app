import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { APP_NAME } from '@/config/brand';
import { LOGO_BLACK, LOGO_WHITE } from '@/config/logoSvg';
import { useApp } from '@/state/AppState';

/** Seitenverhältnis des Logos (aus der viewBox). Nie verzerren: Höhe folgt immer der Breite. */
const RATIO = (() => {
  const m = LOGO_WHITE.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  return m ? Number(m[1]) / Number(m[2]) : 1.6;
})();

/**
 * Endgültiges RABYFIT-Logo (Ramy, 17.12.2026). Helle Version auf dunklem Hintergrund, dunkle auf hellem.
 * Keine Effekte darauf. Die Dateien liegen in assets/brand; nach einer Änderung `node scripts/logo-to-ts.mjs` ausführen.
 */
export function Logo({ width = 120 }: { width?: number }) {
  const { scheme } = useApp();
  const height = width / RATIO;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={APP_NAME} style={{ width, height }}>
      <SvgXml xml={scheme === 'dark' ? LOGO_WHITE : LOGO_BLACK} width={width} height={height} />
    </View>
  );
}
