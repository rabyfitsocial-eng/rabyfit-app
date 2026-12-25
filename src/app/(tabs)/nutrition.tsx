import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, IconButton, ProgressBar, Row, Screen, Section, T } from '@/components/ui';
import { entriesFor, mealForHour, MEALS, portion, shiftDay, targetsFor, total, WATER_ML, type DiaryEntry, type Meal } from '@/lib/nutrition';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Nutrition() {
  const { t, lang, colors, profile, nutrition, water, addWater } = useApp();
  // Nur ein Abstand zu heute, damit die Seite nach Mitternacht von selbst weiterspringt
  const [back, setBack] = useState(0);
  if (!profile) return null;

  const today = todayKey();
  const date = shiftDay(today, -back);
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const fmt = (n: number) => Math.round(n).toLocaleString(locale);
  const litres = (ml: number) => (ml / 1000).toLocaleString(locale, { maximumFractionDigits: 2 });

  const entries = entriesFor(nutrition.diary, date);
  const sum = total(entries);
  const target = targetsFor(profile, nutrition.goal);
  const left = target ? target.kcal - Math.round(sum.kcal) : 0;
  const waterMl = water.date === today ? water.ml : 0;
  const dayName =
    back === 0
      ? t('nutrition.today')
      : back === 1
        ? t('nutrition.yesterday')
        : new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long' });
  const add = (meal: Meal) => router.push({ pathname: '/food', params: { date, meal } });

  return (
    <Screen title={t('nutrition.title')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-back" label={t('nutrition.prevDay')} onPress={() => setBack(back + 1)} />
        <T variant="h3">{dayName}</T>
        {back > 0 ? <IconButton icon="chevron-forward" label={t('nutrition.nextDay')} onPress={() => setBack(back - 1)} /> : <View style={{ width: 22 }} />}
      </View>

      <View style={{ gap: spacing.md }}>
        <View>
          <T variant="hero">{fmt(target ? Math.abs(left) : sum.kcal)}</T>
          <T muted>{t(target ? (left >= 0 ? 'nutrition.left' : 'nutrition.over') : 'nutrition.eaten')}</T>
        </View>
        {target && (
          <>
            <ProgressBar progress={sum.kcal / target.kcal} height={8} />
            <T variant="small" muted>
              {t('nutrition.ofGoal', { eaten: fmt(sum.kcal), goal: fmt(target.kcal) })}
            </T>
          </>
        )}
        <View style={{ flexDirection: 'row', gap: spacing.lg, paddingTop: spacing.sm }}>
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <View key={k} style={{ flex: 1, gap: spacing.xs }}>
              <T variant="label" muted numberOfLines={1}>
                {t(`nutrition.${k}`)}
              </T>
              <T variant="numberSm">{fmt(sum[k])} g</T>
              {target && (
                <>
                  <ProgressBar progress={sum[k] / target[k]} />
                  <T variant="small" muted>
                    {t('nutrition.of', { n: fmt(target[k]) })}
                  </T>
                </>
              )}
            </View>
          ))}
        </View>
      </View>

      <Button title={t('nutrition.add')} icon="add" onPress={() => add(mealForHour(new Date().getHours()))} />

      <View>
        {MEALS.map((meal) => (
          <MealBlock key={meal} meal={meal} entries={entries.filter((e) => e.meal === meal)} onAdd={() => add(meal)} />
        ))}
      </View>

      <Row title={t('nutrition.week.title')} hint={t('nutrition.week.hint')} onPress={() => router.push({ pathname: '/food/week', params: { date } })}>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Row>

      {back === 0 && (
        <Section title={t('nutrition.water')} action={<T muted>{t('nutrition.waterOf', { n: litres(waterMl), total: litres(WATER_ML) })}</T>}>
          <ProgressBar progress={waterMl / WATER_ML} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xl }}>
            <Button title={t('nutrition.waterAdd')} icon="add" variant="secondary" style={{ flex: 1 }} onPress={() => addWater(250)} />
            {waterMl > 0 && <IconButton icon="arrow-undo" label={t('nutrition.waterUndo')} onPress={() => addWater(-250)} />}
          </View>
          <T variant="small" muted>
            {t('nutrition.waterHint')}
          </T>
        </Section>
      )}

      <Row
        title={t(nutrition.goal ? 'nutrition.goal' : 'nutrition.setGoal')}
        hint={nutrition.goal ? undefined : t('nutrition.setGoalHint')}
        value={target ? `${fmt(target.kcal)} kcal` : undefined}
        onPress={() => router.push('/food/goal')}
      >
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Row>
      <T variant="small" faint>
        {t('nutrition.localOnly')}
      </T>
    </Screen>
  );
}

/** Ab fünf Einträgen klappt eine Mahlzeit zu, damit die Seite kurz bleibt */
const SHORT = 3;

function MealBlock({ meal, entries, onAdd }: { meal: Meal; entries: DiaryEntry[]; onAdd: () => void }) {
  const { t, lang, colors } = useApp();
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const kcal = (n: number) => Math.round(n).toLocaleString(locale);
  const [open, setOpen] = useState(false);
  const long = entries.length > SHORT + 1;
  return (
    <View style={[styles.meal, { borderTopColor: colors.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('nutrition.addTo', { meal: t(`nutrition.meals.${meal}`) })}
        onPress={onAdd}
        style={({ pressed }) => [styles.line, { minHeight: 56, opacity: pressed ? 0.6 : 1 }]}
      >
        <T variant="h3" style={{ flex: 1 }}>
          {t(`nutrition.meals.${meal}`)}
        </T>
        {entries.length > 0 && <T variant="h3">{kcal(total(entries).kcal)}</T>}
        <Ionicons name="add" size={22} color={colors.accentText} />
      </Pressable>
      {(long && !open ? entries.slice(0, SHORT) : entries).map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/food/portion', params: { entry: e.id } })}
          style={({ pressed }) => [styles.line, { minHeight: 44, opacity: pressed ? 0.6 : 1 }]}
        >
          <T variant="small" muted style={{ flex: 1 }} numberOfLines={2}>
            {e.food.name}
          </T>
          <T variant="small" muted>
            {e.grams.toLocaleString(locale)} g
          </T>
          <T variant="small" style={{ minWidth: 44, textAlign: 'right' }}>
            {kcal(portion(e.food.per100, e.grams).kcal)}
          </T>
          <View style={{ width: 22 }} />
        </Pressable>
      ))}
      {long && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={({ pressed }) => [styles.line, { minHeight: 44, opacity: pressed ? 0.6 : 1 }]}
        >
          <T variant="small" accent style={{ flex: 1 }}>
            {open ? t('nutrition.showLess') : t('nutrition.showAll', { n: entries.length })}
          </T>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accentText} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  meal: { borderTopWidth: 1, paddingBottom: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
