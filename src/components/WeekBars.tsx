import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { T } from '@/components/ui';
import { MEALS, type WeekDay } from '@/lib/nutrition';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

const HEIGHT = 170;

/** Ein Balken pro Tag, gestapelt nach Mahlzeit, mit gestrichelter Linie für das Tagesziel. Antippen wählt einen Tag. */
export function WeekBars({
  days,
  goal,
  selected,
  onSelect,
}: {
  days: WeekDay[];
  goal?: number;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const { t, lang, colors } = useApp();
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const top = Math.max(goal ?? 0, ...days.map((d) => d.sum.kcal), 1) * 1.06;
  const px = (kcal: number) => (kcal / top) * HEIGHT;
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {days.map((d) => {
          const day = new Date(`${d.date}T12:00:00`);
          const on = selected === d.date;
          return (
            <Pressable
              key={d.date}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t('nutrition.week.dayLabel', {
                day: day.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }),
                n: Math.round(d.sum.kcal).toLocaleString(locale),
              })}
              onPress={() => onSelect(d.date)}
              style={{ flex: 1, alignItems: 'center', opacity: selected && !on ? 0.45 : 1 }}
            >
              <View style={[styles.column, { borderBottomColor: colors.textFaint }]}>
                <View style={styles.bar}>
                  {MEALS.map((m, i) => [m, colors.meals[i]] as const)
                    .filter(([m]) => d.meals[m] > 0)
                    .reverse()
                    .map(([m, color]) => (
                      // Die Lücke in Hintergrundfarbe trennt die Mahlzeiten, ohne die Höhe zu verfälschen
                      <View key={m} style={{ height: px(d.meals[m]), backgroundColor: color, borderTopWidth: 2, borderTopColor: colors.bg }} />
                    ))}
                </View>
              </View>
              <T variant="label" muted={!on} style={{ paddingTop: spacing.sm }}>
                {day.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '').slice(0, 2)}
              </T>
              <T variant="label" muted={!on}>
                {day.getDate()}
              </T>
            </Pressable>
          );
        })}
      </View>
      {goal ? (
        <Svg pointerEvents="none" width="100%" height={2} style={{ position: 'absolute', left: 0, right: 0, top: HEIGHT - px(goal) }}>
          <Line x1="0" y1="1" x2="100%" y2="1" stroke={colors.text} strokeWidth={1.5} strokeDasharray="5 4" />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { height: HEIGHT, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1 },
  bar: { width: 26, borderTopLeftRadius: 2, borderTopRightRadius: 2, overflow: 'hidden' },
});
