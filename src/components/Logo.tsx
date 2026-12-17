import Svg, { Circle, G, Path } from 'react-native-svg';
import { Text, View } from 'react-native';

import { APP_NAME } from '@/config/brand';
import { useApp } from '@/state/AppState';
import { fonts } from '@/theme/colors';

/**
 * RABYFIT-Zeichen: drei Bögen für Fitness, Recovery und Health & Prevention, in der Mitte ein R.
 * Eigener Entwurf (Design v2). Wird das Logo geändert, diese Datei, assets/logo.svg und die App-Icons in assets/ anpassen.
 */
export function LogoMark({ size = 40 }: { size?: number }) {
  const { colors } = useApp();
  const arc = { r: 54, fill: 'none', strokeWidth: 15, strokeDasharray: '105 234.3', strokeLinecap: 'round' as const, rotation: -90 };
  return (
    <Svg width={size} height={size} viewBox="-90 -90 180 180" accessibilityLabel={APP_NAME}>
      <G>
        <Circle {...arc} stroke={colors.fitness} />
        <Circle {...arc} stroke={colors.recovery} strokeDashoffset={-113.1} />
        <Circle {...arc} stroke={colors.prevention} strokeDashoffset={-226.2} />
      </G>
      <Path
        d="M-14 22V-22h17a12 12 0 0 1 0 24h-17m17 0l12 20"
        fill="none"
        stroke={colors.text}
        strokeWidth={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Zeichen mit Schriftzug */
export function Logo({ size = 40 }: { size?: number }) {
  const { colors } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} />
      <Text style={{ color: colors.text, fontSize: size * 0.55, lineHeight: size * 0.7, fontFamily: fonts.display, letterSpacing: size * 0.02 }}>
        {APP_NAME}
      </Text>
    </View>
  );
}
