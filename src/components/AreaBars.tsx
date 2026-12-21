import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import { T } from '@/components/ui';
import { AREAS, type Area } from '@/lib/areas';
import type { Bucket } from '@/lib/progress';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/**
 * Gestapelte Balken: erledigte Sätze je Bereich (Fitness unten, Recovery Mitte, Prevention oben).
 * Leere Abschnitte bekommen einen flachen Platzhalter, damit die Zeitachse lesbar bleibt.
 */
export function AreaBars({
  buckets,
  labels,
  highlight,
  height = 150,
}: {
  buckets: Bucket[];
  labels: string[];
  /** Index des aktuellen Abschnitts (heute / diese Woche / dieser Monat) */
  highlight?: number;
  height?: number;
}) {
  const { colors } = useApp();
  const width = 320;
  const n = buckets.length;
  const gap = n > 8 ? 6 : 12;
  const barW = (width - gap * (n - 1)) / n;
  const totals = buckets.map((b) => AREAS.reduce((s, a) => s + b.sets[a], 0));
  const max = Math.max(1, ...totals);
  const usable = height - 4;
  const color: Record<Area, string> = { fitness: colors.fitness, recovery: colors.recovery, prevention: colors.prevention };

  return (
    <View style={{ gap: spacing.sm }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={colors.line} strokeWidth={1} />
        {buckets.map((b, i) => {
          const x = i * (barW + gap);
          if (totals[i] === 0) {
            return <Rect key={i} x={x} y={height - 4} width={barW} height={3} rx={1.5} fill={colors.surfaceAlt} />;
          }
          let y = height;
          return AREAS.map((a) => {
            const h = (b.sets[a] / max) * usable;
            if (h <= 0) return null;
            y -= h;
            return <Rect key={`${i}-${a}`} x={x} y={y} width={barW} height={h} rx={3} fill={color[a]} opacity={highlight === undefined || highlight === i ? 1 : 0.75} />;
          });
        })}
      </Svg>
      <View style={{ flexDirection: 'row' }}>
        {labels.map((l, i) => (
          <T
            key={i}
            variant="label"
            faint={highlight !== i}
            style={{ flex: 1, textAlign: 'center', fontSize: n > 8 ? 11 : 13 }}
            numberOfLines={1}
          >
            {l}
          </T>
        ))}
      </View>
    </View>
  );
}
