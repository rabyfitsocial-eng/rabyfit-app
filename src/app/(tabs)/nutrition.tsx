import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Ring, Slant } from '@/components/kit';
import { Band, Button, ProgressBar, Row, Screen, T } from '@/components/ui';
import { WeekStrip, type DayMark } from '@/components/WeekStrip';
import { haptic } from '@/lib/haptic';
import { entriesFor, mealForHour, MEALS, portion, targetsFor, total, WATER_ML, type DiaryEntry, type Meal } from '@/lib/nutrition';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Nutrition() {
  const { t, lang, colors, profile, nutrition } = useApp();
  // Ohne Auswahl gilt immer heute, auch nach Mitternacht
  const [picked, setPicked] = useState<string | null>(null);
  const mark = useCallback((d: string): DayMark => (nutrition.diary.some((e) => e.date === d) ? 'done' : undefined), [nutrition.diary]);
  if (!profile) return null;

  const today = todayKey();
  const date = picked ?? today;
  const fmt = (n: number) => Math.round(n).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB');
  const entries = entriesFor(nutrition.diary, date);
  const sum = total(entries);
  const target = targetsFor(profile, nutrition.goal);
  const left = target ? target.kcal - Math.round(sum.kcal) : 0;
  const params = (meal: Meal) => ({ date, meal });
  const now = mealForHour(new Date().getHours());

  return (
    <Screen area={t('nutrition.title')}>
      <WeekStrip value={date} onChange={(d) => setPicked(d === today ? null : d)} mark={mark} />

      <Band style={{ gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xl }}>
          <Ring
            progress={target ? sum.kcal / target.kcal : 0}
            size={138}
            width={11}
            label={target ? t('nutrition.ofGoal', { eaten: fmt(sum.kcal), goal: fmt(target.kcal) }) : `${fmt(sum.kcal)} ${t('nutrition.eaten')}`}
          >
            <T variant="number" style={{ fontSize: 25 }}>
              {fmt(target ? Math.abs(left) : sum.kcal)}
            </T>
            <T variant="label" muted>
              {t(target ? (left >= 0 ? 'nutrition.left' : 'nutrition.overShort') : 'nutrition.eaten')}
            </T>
          </Ring>
          <View style={{ flex: 1, gap: 13 }}>
            {(['protein', 'carbs', 'fat'] as const).map((k) => (
              <View key={k} style={{ gap: 5 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
                  <T variant="label" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                    {t(`nutrition.${k}`)}
                  </T>
                  <T variant="label">{target ? `${fmt(sum[k])} / ${fmt(target[k])} g` : `${fmt(sum[k])} g`}</T>
                </View>
                {target && <ProgressBar progress={sum[k] / target[k]} height={5} />}
              </View>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button icon="camera" title={t('nutrition.capture')} onPress={() => router.push({ pathname: '/sheet/food', params: params(now) })} style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('nutrition.search')}
            onPress={() => router.push({ pathname: '/food', params: params(now) })}
            style={({ pressed }) => [styles.search, { backgroundColor: colors.raised, opacity: pressed ? 0.6 : 1 }]}
          >
            <Icon name="search" />
          </Pressable>
        </View>
      </Band>

      <View>
        {MEALS.map((meal) => (
          <MealBlock key={meal} meal={meal} entries={entries.filter((e) => e.meal === meal)} onAdd={() => router.push({ pathname: '/food', params: params(meal) })} />
        ))}
        {date === today && <Water />}
      </View>

      <View>
        <Row icon="progress" title={t('nutrition.week.title')} hint={t('nutrition.week.hint')} onPress={() => router.push({ pathname: '/food/week', params: { date } })} />
        <Row
          icon="flame"
          title={t(nutrition.goal ? 'nutrition.goal' : 'nutrition.setGoal')}
          hint={nutrition.goal ? undefined : t('nutrition.setGoalHint')}
          value={target ? `${fmt(target.kcal)} kcal` : undefined}
          onPress={() => router.push('/food/goal')}
        />
      </View>
      <T variant="label" faint>
        {t('nutrition.localOnly')}
      </T>
    </Screen>
  );
}

/** Wasser: ein schräger Strich je Glas */
function Water() {
  const { t, lang, colors, water, addWater } = useApp();
  const ml = water.date === todayKey() ? water.ml : 0;
  const litres = (n: number) => (n / 1000).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 2 });
  const change = (n: number) => {
    haptic.tick();
    addWater(n);
  };
  return (
    <View style={[styles.line, { minHeight: 64 }]}>
      <Icon name="drop" color={colors.accentText} />
      <View style={{ flex: 1 }}>
        <T variant="h3">{t('nutrition.water')}</T>
        <T variant="label" muted>
          {t('nutrition.waterOf', { n: litres(ml), total: litres(WATER_ML) })}
        </T>
      </View>
      <View style={{ flexDirection: 'row' }} accessible={false}>
        {Array.from({ length: Math.round(WATER_ML / 250) }, (_, i) => (
          <View key={i} style={{ width: 15, height: 22, marginLeft: -2 }}>
            <Slant width={15} height={22} color={i < Math.floor(ml / 250) ? colors.accent : 'none'} stroke={colors.accent} />
          </View>
        ))}
      </View>
      {ml > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel={t('nutrition.waterUndo')} hitSlop={6} onPress={() => change(-250)} style={styles.plus}>
          <Icon name="minus" color={colors.textMuted} />
        </Pressable>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={t('nutrition.waterAdd')} hitSlop={6} onPress={() => change(250)} style={styles.plus}>
        <Icon name="plus" color={colors.accentText} />
      </Pressable>
    </View>
  );
}

/** Eine Zeile je Mahlzeit. Antippen klappt die Einträge auf, das Plus trägt etwas ein. */
function MealBlock({ meal, entries, onAdd }: { meal: Meal; entries: DiaryEntry[]; onAdd: () => void }) {
  const { t, lang, colors } = useApp();
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const kcal = (n: number) => Math.round(n).toLocaleString(locale);
  const [open, setOpen] = useState(false);
  const name = t(`nutrition.meals.${meal}`);
  const filled = entries.length > 0;
  return (
    <View style={{ paddingBottom: open && filled ? spacing.sm : 0 }}>
      <View style={[styles.line, { minHeight: 60 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={filled ? { expanded: open } : undefined}
          onPress={() => {
            if (!filled) return onAdd();
            haptic.tick();
            setOpen(!open);
          }}
          style={({ pressed }) => [styles.line, { flex: 1, minHeight: 60, opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={{ flex: 1, gap: 1 }}>
            <T variant="h3">{name}</T>
            {!open && (
              <T variant="label" muted numberOfLines={1}>
                {filled ? entries.map((e) => e.food.name).join(', ') : t('nutrition.nothing')}
              </T>
            )}
          </View>
          {filled && <T variant="numberSm">{kcal(total(entries).kcal)}</T>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('nutrition.addTo', { meal: name })} hitSlop={8} onPress={onAdd} style={styles.plus}>
          <Icon name="plus" color={colors.accentText} />
        </Pressable>
      </View>
      {open &&
        entries.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/food/portion', params: { entry: e.id } })}
            style={({ pressed }) => [styles.line, { minHeight: 44, opacity: pressed ? 0.6 : 1 }]}
          >
            <T variant="small" style={{ flex: 1 }} numberOfLines={2}>
              {e.food.name}
            </T>
            <T variant="small" muted>
              {e.grams.toLocaleString(locale)} g
            </T>
            <T variant="small" style={{ minWidth: 44, textAlign: 'right' }}>
              {kcal(portion(e.food.per100, e.grams).kcal)}
            </T>
            <View style={{ width: 30, alignItems: 'center' }}>
              <Icon name="forward" size={16} color={colors.textMuted} />
            </View>
          </Pressable>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  plus: { width: 30, height: 44, alignItems: 'center', justifyContent: 'center' },
  search: { width: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
});
