import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { SLANT } from '@/theme/colors';

/** Verlauf als eine Linie, der aktuelle Stand ist der Punkt am Ende */
export function TrendLine({ values, height = 76, label }: { values: number[]; height?: number; label: string }) {
  const { colors } = useApp();
  const [w, setW] = useState(0);
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const at = (v: number, i: number) => [6 + (i / (values.length - 1)) * (w - 14), height - 7 - ((v - min) / span) * (height - 16)] as const;
  const [ex, ey] = at(values[values.length - 1], values.length - 1);
  return (
    <View accessible accessibilityLabel={label} style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Path d={values.map((v, i) => `${i ? 'L' : 'M'}${at(v, i).join(' ')}`).join('')} fill="none" stroke={colors.accent} strokeWidth={3} strokeLinejoin="miter" />
          <Circle cx={ex} cy={ey} r={5} fill={colors.text} />
        </Svg>
      )}
    </View>
  );
}

/** Schräge Balken, der letzte ist die laufende Woche */
export function WorkoutBars({ items, goal, height = 84 }: { items: { label: string; a11y: string; n: number }[]; goal: number; height?: number }) {
  const { colors } = useApp();
  const [w, setW] = useState(0);
  const max = Math.max(1, goal, ...items.map((i) => i.n));
  const cell = w / items.length;
  const lean = height * SLANT;
  const bar = Math.max(6, cell - lean - 4);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height }}>
        {w > 0 && (
          <Svg width={w} height={height}>
            {items.map((it, i) => {
              const h = it.n ? (it.n / max) * height : 3;
              const x = i * cell + 2;
              const l = h * SLANT;
              return <Path key={i} d={`M${x} ${height}L${x + l} ${height - h}H${x + l + bar}L${x + bar} ${height}Z`} fill={i === items.length - 1 ? colors.accent : it.n ? colors.meals[3] : colors.raised} />;
            })}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {items.map((it, i) => (
          <View key={i} accessible accessibilityLabel={it.a11y} style={{ flex: 1, paddingTop: 5 }}>
            <T variant="label" muted={i < items.length - 1} numberOfLines={1} style={{ fontSize: 11 }}>
              {it.label}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}
