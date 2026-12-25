import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export type Bar = {
  /** Erster Tag */
  start: string;
  main: number;
  /** Zweiter Teil obenauf, z. B. Mittagsschlaf */
  extra?: number;
  /** Unter dem Balken, leer lässt den Platz frei */
  label: string;
  a11y: string;
};

/** Ein Balken je Tag oder Monat. Gestrichelt der Durchschnitt oder das Ziel. */
export function PeriodBars({ bars, average, max, selected, onSelect, height = 150 }: { bars: Bar[]; average?: number | null; /** Feste Skala, sonst richtet sie sich nach dem höchsten Wert */ max?: number; selected?: string | null; onSelect?: (start: string) => void; height?: number }) {
  const { colors } = useApp();
  const top = max ?? (Math.max(average ?? 0, ...bars.map((b) => b.main + (b.extra ?? 0))) * 1.06 || 1);
  const px = (min: number) => (min / top) * height;
  const labels = bars.some((b) => b.label);
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {bars.map((b) => {
          const on = selected === b.start;
          const column = (
            <View style={[styles.column, { height, borderBottomColor: colors.textFaint }]}>
              {!!b.extra && <View style={[styles.bar, { height: px(b.extra), backgroundColor: colors.textMuted }]} />}
              {b.main > 0 && <View style={[styles.bar, { height: px(b.main), backgroundColor: colors.accent, borderTopWidth: b.extra ? 2 : 0, borderTopColor: colors.bg }]} />}
            </View>
          );
          // Ohne Auswahl nur ein Bild, die umgebende Zeile ist dann der Knopf
          if (!onSelect)
            return (
              <View key={b.start} style={{ flex: 1 }}>
                {column}
              </View>
            );
          return (
            <Pressable
              key={b.start}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={b.a11y}
              onPress={() => onSelect(b.start)}
              style={{ flex: 1, opacity: selected && !on ? 0.45 : 1 }}
            >
              {column}
              {labels && (
                <View style={{ height: 26, paddingTop: spacing.sm, alignItems: 'center' }}>
                  {/* Breiter als die Spalte, sonst brechen Zahlen in der Monatsansicht um */}
                  <View style={{ width: 28 }}>
                    <T variant="label" muted={!on} numberOfLines={1} style={{ textAlign: 'center' }}>
                      {b.label}
                    </T>
                  </View>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {average ? (
        <Svg pointerEvents="none" width="100%" height={2} style={{ position: 'absolute', left: 0, right: 0, top: height - px(average) }}>
          <Line x1="0" y1="1" x2="100%" y2="1" stroke={colors.text} strokeWidth={1.5} strokeDasharray="5 4" />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1 },
  bar: { width: '62%', maxWidth: 26 },
});
