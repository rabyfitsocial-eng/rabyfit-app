import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/NumberField';
import { Button, Chip, Metric, Screen, T } from '@/components/ui';
import { backToDiary, readDate, readFood, readMeal, type FoodParams } from '@/lib/foodNav';
import { mealForHour, MEALS, parseAmount, portion, type Meal } from '@/lib/nutrition';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

const QUICK = [50, 100, 150, 200, 300];

/** Menge wählen und eintragen, oder einen vorhandenen Eintrag ändern */
export default function Portion() {
  const { t, lang, colors, nutrition, saveFood, removeFood } = useApp();
  const params = useLocalSearchParams<FoodParams & { grams?: string }>();
  // Beim Öffnen einmal festhalten: nach dem Löschen gibt es den Eintrag nicht mehr
  const [old] = useState(() => nutrition.diary.find((e) => e.id === params.entry));
  const food = old?.food ?? readFood(params.food);
  const [amount, setAmount] = useState(() => String(old?.grams ?? params.grams ?? food?.servingG ?? 100).replace('.', lang === 'de' ? ',' : '.'));
  const [meal, setMeal] = useState<Meal>(() => old?.meal ?? readMeal(params.meal, mealForHour(new Date().getHours())));
  const [id] = useState(() => old?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  if (!food)
    return (
      <Screen title={t('nutrition.amount')} showHeaderActions={false} onBack={() => router.back()}>
        <T muted>{t('nutrition.notFound')}</T>
      </Screen>
    );

  const grams = parseAmount(amount);
  const ok = grams !== null && grams >= 1 && grams <= 5000;
  const n = portion(food.per100, ok ? grams : 0);
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const g = (x: number) => x.toLocaleString(locale, { maximumFractionDigits: x < 10 ? 1 : 0 });
  const quick = food.servingG ? [food.servingG, ...QUICK.filter((q) => q !== food.servingG)] : QUICK;

  return (
    <Screen eyebrow={food.brand} title={food.name} showHeaderActions={false} onBack={() => router.back()}>
      <View style={{ gap: spacing.lg }}>
        <View>
          <T variant="hero">{Math.round(n.kcal).toLocaleString(locale)}</T>
          <T muted>kcal</T>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Metric small label={t('nutrition.protein')} value={g(n.protein)} unit="g" />
          <Metric small label={t('nutrition.carbs')} value={g(n.carbs)} unit="g" />
          <Metric small label={t('nutrition.fat')} value={g(n.fat)} unit="g" />
        </View>
      </View>

      <View style={{ gap: spacing.md }}>
        <Field label={t('nutrition.amount')} hint={t('nutrition.grams')} value={amount} onChange={setAmount} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {quick.map((q) => (
            <Chip key={q} label={q === food.servingG ? t('nutrition.serving', { n: q }) : `${q} g`} selected={grams === q} onPress={() => setAmount(String(q))} />
          ))}
        </View>
        {!ok && (
          <T variant="small" style={{ color: colors.danger }}>
            {t('nutrition.badAmount')}
          </T>
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <T variant="h3">{t('nutrition.meal')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {MEALS.map((m) => (
            <Chip key={m} label={t(`nutrition.meals.${m}`)} selected={m === meal} onPress={() => setMeal(m)} />
          ))}
        </View>
      </View>

      <Button
        title={t(old ? 'nutrition.update' : 'nutrition.save')}
        icon="checkmark"
        disabled={!ok}
        onPress={() => {
          if (!ok) return;
          saveFood({ id, date: old?.date ?? readDate(params.date, todayKey()), meal, food, grams });
          backToDiary();
        }}
      />
      {old && (
        <Button
          title={t('nutrition.remove')}
          variant="danger"
          onPress={() => {
            removeFood(old.id);
            backToDiary();
          }}
        />
      )}
      <T variant="small" faint>
        {t({ bls: 'nutrition.credit', off: 'nutrition.creditOff', own: 'nutrition.creditOwn', ai: 'nutrition.creditAi' }[food.source])}
      </T>
    </Screen>
  );
}
