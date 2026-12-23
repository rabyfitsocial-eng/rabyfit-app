import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/NumberField';
import { Button, Screen, T } from '@/components/ui';
import type { FoodParams } from '@/lib/foodNav';
import { parseAmount, validPer100, type Food } from '@/lib/nutrition';
import { useApp } from '@/state/AppState';

/** Eigenes Lebensmittel mit den Werten von der Packung */
export default function OwnFood() {
  const { t, colors } = useApp();
  const { date, meal, code, name: known } = useLocalSearchParams<FoodParams>();
  const [name, setName] = useState(known ?? '');
  const [v, setV] = useState({ kcal: '', protein: '', carbs: '', fat: '' });
  const set = (k: keyof typeof v) => (s: string) => setV((x) => ({ ...x, [k]: s }));

  const kcal = parseAmount(v.kcal);
  // Leere Nährstoffe sind erlaubt und zählen als 0, Unsinn nicht
  const [protein, carbs, fat] = [v.protein, v.carbs, v.fat].map((s) => (s.trim() ? parseAmount(s) : 0));
  const per100 = kcal !== null && protein !== null && carbs !== null && fat !== null ? { kcal, protein, carbs, fat } : null;
  const valid = !!per100 && validPer100(per100);

  return (
    <Screen title={t('nutrition.ownTitle')} showHeaderActions={false} onBack={() => router.back()}>
      <T muted>{t('nutrition.ownText')}</T>
      <View>
        <Field label={t('nutrition.name')} value={name} onChange={setName} keyboard="default" maxLength={80} autoFocus={!known} />
        <Field label={t('nutrition.kcal100')} value={v.kcal} onChange={set('kcal')} />
        {(['protein', 'carbs', 'fat'] as const).map((k) => (
          <Field key={k} label={t('nutrition.grams100', { name: t(`nutrition.${k}`) })} hint={t('nutrition.optional')} value={v[k]} onChange={set(k)} />
        ))}
      </View>
      {v.kcal.trim() !== '' && !valid && (
        <T variant="small" style={{ color: colors.danger }}>
          {t('nutrition.ownBad')}
        </T>
      )}
      <Button
        title={t('nutrition.next')}
        disabled={!valid || !name.trim()}
        onPress={() => {
          if (!per100) return;
          const food: Food = { id: code ? `own:${code}` : `own:${Date.now()}`, name: name.trim(), source: 'own', per100 };
          router.push({ pathname: '/food/portion', params: { ...(date ? { date } : {}), ...(meal ? { meal } : {}), food: JSON.stringify(food) } });
        }}
      />
    </Screen>
  );
}
