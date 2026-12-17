import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { T } from '@/components/ui';
import { useApp } from '@/state/AppState';

/** Ring für die Tagesform (0 bis 100) in der Recovery-Farbe */
export function ReadinessRing({ score, size = 140, stroke = 12, label }: { score: number; size?: number; stroke?: number; label?: string }) {
  const { colors } = useApp();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, score)) / 100;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${label ?? ''} ${score}`}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.recovery}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c * p} ${c}`}
          strokeLinecap="round"
          rotation={-90}
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <T variant="number" style={{ fontSize: size * 0.3, lineHeight: size * 0.34 }}>
        {score}
      </T>
      {label && size >= 100 ? (
        <T variant="label" muted>
          {label}
        </T>
      ) : null}
    </View>
  );
}
