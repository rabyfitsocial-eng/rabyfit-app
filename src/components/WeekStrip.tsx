import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Slant } from '@/components/kit';
import { T } from '@/components/ui';
import { haptic } from '@/lib/haptic';
import { shiftDay } from '@/lib/nutrition';
import { mondayOf } from '@/lib/schedule';
import { todayKey, useApp } from '@/state/AppState';
import { font, spacing } from '@/theme/colors';

/** So viele Wochen zurück lässt sich wischen (ein halbes Jahr) */
const WEEKS = 26;

export type DayMark = 'done' | 'planned' | undefined;

/**
 * Woche zum Antippen, seitlich wischbar. Unter dem Tag: gefüllter Strich = erledigt, leerer = geplant.
 * `ahead` erlaubt kommende Tage bis zum Ende der nächsten Woche.
 */
export function WeekStrip({ value, onChange, mark, ahead }: { value: string; onChange: (date: string) => void; mark: (date: string) => DayMark; ahead?: boolean }) {
  const { lang, colors, t } = useApp();
  const { width } = useWindowDimensions();
  const today = todayKey();
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const first = shiftDay(mondayOf(today), -7 * WEEKS);
  const weeks = useMemo(() => Array.from({ length: WEEKS + (ahead ? 2 : 1) }, (_, i) => shiftDay(first, i * 7)), [first, ahead]);
  const list = useRef<FlatList<string>>(null);
  const [page, setPage] = useState(WEEKS);
  const cell = (width - 2 * EDGE) / 7;
  const elsewhere = value !== today || page !== WEEKS;

  return (
    <View style={{ marginHorizontal: -spacing.xl }}>
      <FlatList
        ref={list}
        key={width}
        data={weeks}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={WEEKS}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        keyExtractor={(w) => w}
        extraData={[value, mark]}
        onScroll={(e) => {
          const p = Math.round(e.nativeEvent.contentOffset.x / width);
          if (p !== page && weeks[p]) setPage(p);
        }}
        scrollEventThrottle={64}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: EDGE, flexDirection: 'row' }}>
            {Array.from({ length: 7 }, (_, i) => {
              const date = shiftDay(item, i);
              const d = new Date(`${date}T12:00:00`);
              const on = date === value;
              const off = !ahead && date > today;
              const m = mark(date);
              return (
                <Pressable
                  key={date}
                  disabled={off}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, disabled: off }}
                  accessibilityLabel={[
                    date === today ? t('nutrition.today') : null,
                    d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }),
                    m ? t(`week.${m}`) : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  onPress={() => {
                    if (!on) haptic.tick();
                    onChange(date);
                  }}
                  style={({ pressed }) => [styles.day, { width: cell, opacity: off ? 0.4 : pressed ? 0.6 : 1 }]}
                >
                  <T variant="label" muted={!on} style={{ fontSize: 12, lineHeight: 15 }}>
                    {d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 2)}
                  </T>
                  <View style={styles.num}>
                    {on && <Slant width={40} height={34} color={colors.text} />}
                    <T variant="h3" style={{ color: on ? colors.bg : date === today ? colors.accentText : colors.text, fontFamily: font.h3.fontFamily }}>
                      {String(d.getDate())}
                    </T>
                  </View>
                  <View style={{ width: 16, height: 6 }}>{m && <Slant width={16} height={6} color={m === 'done' ? colors.accent : 'none'} stroke={colors.accent} />}</View>
                </Pressable>
              );
            })}
          </View>
        )}
      />
      {elsewhere && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptic.tick();
            list.current?.scrollToIndex({ index: WEEKS });
            onChange(today);
          }}
          hitSlop={6}
          style={styles.back}
        >
          <T variant="small" muted>
            {new Date(`${page === weeks.indexOf(mondayOf(value)) ? value : weeks[page]}T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
          </T>
          <T variant="small" accent>
            {t('week.toToday')}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const EDGE = 12;

const styles = StyleSheet.create({
  day: { alignItems: 'center', gap: 4, paddingVertical: 2 },
  num: { width: 40, height: 34, alignItems: 'center', justifyContent: 'center' },
  back: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
});
