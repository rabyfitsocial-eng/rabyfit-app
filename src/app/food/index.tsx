import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, Row, Screen, Section, T } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { foodIndex } from '@/lib/foodData';
import { readDate, readMeal, type FoodParams } from '@/lib/foodNav';
import { searchFoods, toFood } from '@/lib/foodSearch';
import { mealForHour, portion, recentFoods, type Food } from '@/lib/nutrition';
import { todayKey, useApp } from '@/state/AppState';
import { font, spacing } from '@/theme/colors';

/** Lebensmittel finden: suchen, scannen, selbst eingeben oder etwas von neulich nehmen */
export default function FoodSearch() {
  const { t, lang, colors, nutrition } = useApp();
  const params = useLocalSearchParams<FoodParams>();
  const date = readDate(params.date, todayKey());
  const meal = readMeal(params.meal, mealForHour(new Date().getHours()));
  const [query, setQuery] = useState('');
  const late = useDeferredValue(query);
  const typed = late.trim().length >= 2;
  const hits = useMemo(() => (typed ? searchFoods(foodIndex(lang), late).map((r) => toFood(r, lang)) : []), [typed, late, lang]);
  const recent = useMemo(() => recentFoods(nutrition.diary), [nutrition.diary]);
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const kcal = (n: number) => Math.round(n).toLocaleString(locale);
  const pick = (food: Food, grams?: number) =>
    router.push({ pathname: '/food/portion', params: { date, meal, food: JSON.stringify(food), ...(grams ? { grams: String(grams) } : {}) } });

  return (
    <Screen eyebrow={t(`nutrition.meals.${meal}`)} title={t('nutrition.add')} showHeaderActions={false} onBack={() => router.back()}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoFocus={!recent.length}
          placeholder={t('nutrition.search')}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={t('nutrition.search')}
          style={[font.body, { flex: 1, color: colors.text, padding: 0 }]}
        />
      </View>

      {typed ? (
        hits.length ? (
          <View>
            {hits.map((f) => (
              <Row key={f.id} title={f.name} hint={t('nutrition.per100', { n: kcal(f.per100.kcal) })} onPress={() => pick(f)} />
            ))}
          </View>
        ) : (
          <T muted>{t('nutrition.noHits')}</T>
        )
      ) : recent.length ? (
        <Section title={t('nutrition.recent')}>
          <View>
            {recent.map(({ food, grams }) => (
              <Row
                key={food.id}
                title={food.name}
                hint={`${grams.toLocaleString(locale)} g`}
                value={`${kcal(portion(food.per100, grams).kcal)} kcal`}
                onPress={() => pick(food, grams)}
              />
            ))}
          </View>
        </Section>
      ) : (
        <T muted>{t('nutrition.startHint')}</T>
      )}

      <View style={{ gap: spacing.md }}>
        {FEATURES.mealPhoto && (
          <Button title={t('nutrition.photo')} icon="camera-outline" variant="secondary" onPress={() => router.push({ pathname: '/food/photo', params: { date, meal } })} />
        )}
        <Button title={t('nutrition.scan')} icon="barcode-outline" variant="secondary" onPress={() => router.push({ pathname: '/food/scan', params: { date, meal } })} />
        <Button title={t('nutrition.own')} icon="create-outline" variant="ghost" onPress={() => router.push({ pathname: '/food/own', params: { date, meal } })} />
      </View>
      <T variant="small" faint>
        {t('nutrition.credit')}
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingHorizontal: spacing.lg, borderWidth: 1 },
});
