import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { Button, IconButton, ProgressBar, Row, Screen, Section, T } from '@/components/ui';
import { WeekBars } from '@/components/WeekBars';
import { readDate, type FoodParams } from '@/lib/foodNav';
import { DIARY_DAYS, eatenFoods, entriesFor, kcalByMeal, MEALS, shiftDay, targetsFor, total, weekStartOf, weekSummary } from '@/lib/nutrition';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Wochenübersicht: Kalorien je Tag und Mahlzeit, Nährstoffe und gegessene Lebensmittel */
export default function FoodWeek() {
  const { t, lang, colors, profile, nutrition } = useApp();
  const params = useLocalSearchParams<FoodParams>();
  const today = todayKey();
  const [start, setStart] = useState(() => weekStartOf(readDate(params.date, today)));
  const [day, setDay] = useState<string | null>(null);
  const week = useMemo(() => weekSummary(nutrition.diary, start), [nutrition.diary, start]);

  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const fmt = (n: number) => Math.round(n).toLocaleString(locale);
  const target = targetsFor(profile, nutrition.goal);
  const thisWeek = weekStartOf(today);
  const go = (days: number) => {
    setStart(shiftDay(start, days));
    setDay(null);
  };
  const asDate = (d: string, month: 'short' | 'long') => new Date(`${d}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month });
  const name =
    start === thisWeek
      ? t('nutrition.week.this')
      : start === shiftDay(thisWeek, -7)
        ? t('nutrition.week.last')
        : `${asDate(start, 'short')} – ${asDate(shiftDay(start, 6), 'short')}`;

  // Ohne gewählten Tag gelten alle Zahlen für die ganze Woche
  const entries = day ? entriesFor(week.entries, day) : week.entries;
  const shown = day ? total(entries) : week.average;
  const meals = kcalByMeal(entries);
  const kcal = total(entries).kcal;

  return (
    <Screen title={t('nutrition.week.title')} showHeaderActions={false} onBack={() => router.back()}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {start > shiftDay(today, -DIARY_DAYS) ? <IconButton icon="chevron-back" label={t('nutrition.week.prev')} onPress={() => go(-7)} /> : <View style={{ width: 22 }} />}
        <T variant="h3">{name}</T>
        {start < thisWeek ? <IconButton icon="chevron-forward" label={t('nutrition.week.next')} onPress={() => go(7)} /> : <View style={{ width: 22 }} />}
      </View>

      {week.loggedDays === 0 ? (
        <T muted>{t('nutrition.week.empty')}</T>
      ) : (
        <>
          <View style={{ gap: spacing.lg }}>
            <View>
              <T variant="hero">{fmt(shown.kcal)}</T>
              <T muted>{day ? t('nutrition.week.dayTotal', { day: asDate(day, 'long') }) : t(week.loggedDays === 1 ? 'nutrition.week.averageOne' : 'nutrition.week.average', { count: week.loggedDays })}</T>
            </View>
            {target && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Svg width={24} height={2}>
                  <Line x1="0" y1="1" x2="24" y2="1" stroke={colors.text} strokeWidth={1.5} strokeDasharray="5 4" />
                </Svg>
                <T variant="small" muted>
                  {t('nutrition.week.goal', { n: fmt(target.kcal) })}
                </T>
              </View>
            )}
            <WeekBars days={week.days} goal={target?.kcal} selected={day} onSelect={(d) => setDay(d === day ? null : d)} />
            {day ? (
              <Button title={t('nutrition.week.showWeek')} variant="ghost" onPress={() => setDay(null)} />
            ) : (
              <T variant="small" muted>
                {t('nutrition.week.tapDay')}
              </T>
            )}
          </View>

          <Section title={t('nutrition.week.byMeal')}>
            <View>
              {MEALS.map((m, i) => (
                <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.line }}>
                  <View style={{ width: 12, height: 12, backgroundColor: colors.meals[i] }} />
                  <T style={{ flex: 1 }}>{t(`nutrition.meals.${m}`)}</T>
                  <T variant="small" muted>
                    {kcal > 0 ? fmt((meals[m] / kcal) * 100) : 0} %
                  </T>
                  <T variant="small" style={{ minWidth: 80, textAlign: 'right' }}>
                    {fmt(meals[m])} kcal
                  </T>
                </View>
              ))}
            </View>
          </Section>

          <Section
            title={t('nutrition.week.nutrients')}
            action={
              day ? undefined : (
                <T variant="small" muted>
                  {t('nutrition.week.nutrientsAvg')}
                </T>
              )
            }
          >
            <View style={{ flexDirection: 'row', gap: spacing.lg }}>
              {(['protein', 'carbs', 'fat'] as const).map((k) => (
                <View key={k} style={{ flex: 1, gap: spacing.xs }}>
                  <T variant="label" muted numberOfLines={1}>
                    {t(`nutrition.${k}`)}
                  </T>
                  <T variant="numberSm">{fmt(shown[k])} g</T>
                  {target && (
                    <>
                      <ProgressBar progress={shown[k] / target[k]} />
                      <T variant="small" muted>
                        {t('nutrition.of', { n: fmt(target[k]) })}
                      </T>
                    </>
                  )}
                </View>
              ))}
            </View>
          </Section>

          {entries.length > 0 && (
            <Section title={t('nutrition.week.foods')}>
              <View>
                {eatenFoods(entries).map((f) => (
                  <Row key={f.id} title={f.name} hint={f.count > 1 ? t('nutrition.week.times', { n: f.count }) : undefined} value={`${fmt(f.kcal)} kcal`} />
                ))}
              </View>
            </Section>
          )}
        </>
      )}
    </Screen>
  );
}
