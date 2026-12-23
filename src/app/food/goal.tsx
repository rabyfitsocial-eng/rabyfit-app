import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Field } from '@/components/NumberField';
import { Button, Chip, Metric, Option, Screen, T } from '@/components/ui';
import { autoTargets, canCalculate, OWN_KCAL, ownTargets, parseAmount, validBody, type NutritionGoal } from '@/lib/nutrition';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Tagesziel berechnen lassen (mit eigener Einwilligung) oder selbst festlegen */
export default function GoalPage() {
  const { t, lang, colors, profile, nutrition, setNutritionGoal } = useApp();
  const old = nutrition.goal;
  const text = (n?: number) => (n === undefined ? '' : String(n).replace('.', lang === 'de' ? ',' : '.'));
  const [mode, setMode] = useState<NutritionGoal['mode']>(old?.mode ?? 'auto');
  const [weight, setWeight] = useState(text(old?.body?.weightKg));
  const [height, setHeight] = useState(text(old?.body?.heightCm));
  const [age, setAge] = useState(text(old?.body?.age));
  const [own, setOwn] = useState(text(old?.ownKcal));
  const [consent, setConsent] = useState(!!old?.consentAt);
  if (!profile) return null;

  const body = { weightKg: parseAmount(weight), heightCm: parseAmount(height), age: parseAmount(age) };
  const bodyOk = validBody(body);
  const kcal = parseAmount(own);
  const ownOk = kcal !== null && kcal >= OWN_KCAL.min && kcal <= OWN_KCAL.max;
  const allowed = canCalculate(profile.health);
  const targets = mode === 'own' ? (ownOk ? ownTargets(Math.round(kcal)) : null) : allowed && bodyOk ? autoTargets(profile, body) : null;
  // Erst meckern, wenn alles ausgefüllt ist
  const error =
    mode === 'own'
      ? own.length >= 4 && !ownOk
        ? t('nutrition.ownKcalBad', { min: OWN_KCAL.min, max: OWN_KCAL.max })
        : null
      : allowed && weight.length >= 2 && height.length >= 3 && age.length >= 2 && !bodyOk
        ? t('nutrition.bodyBad')
        : null;
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';

  const save = () => {
    if (mode === 'own' && ownOk) setNutritionGoal({ mode, ownKcal: Math.round(kcal) });
    else if (mode === 'auto' && bodyOk && consent) setNutritionGoal({ mode, body, consentAt: old?.consentAt ?? new Date().toISOString() });
    else return;
    router.back();
  };

  return (
    <Screen title={t('nutrition.goalTitle')} showHeaderActions={false} onBack={() => router.back()}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Chip label={t('nutrition.goalAuto')} selected={mode === 'auto'} onPress={() => setMode('auto')} />
        <Chip label={t('nutrition.goalOwn')} selected={mode === 'own'} onPress={() => setMode('own')} />
      </View>

      {mode === 'own' ? (
        <Field label={t('nutrition.ownKcal')} value={own} onChange={setOwn} keyboard="number-pad" maxLength={4} />
      ) : !allowed ? (
        <T>{t('nutrition.pregnancy')}</T>
      ) : (
        <>
          <T muted>{t('nutrition.goalAutoText', { goal: t(`goals.${profile.goal}`) })}</T>
          <View>
            <Field label={t('nutrition.weight')} value={weight} onChange={setWeight} maxLength={5} />
            <Field label={t('nutrition.height')} value={height} onChange={setHeight} keyboard="number-pad" maxLength={3} />
            <Field label={t('nutrition.age')} value={age} onChange={setAge} keyboard="number-pad" maxLength={3} />
          </View>
        </>
      )}
      {error && (
        <T variant="small" style={{ color: colors.danger }}>
          {error}
        </T>
      )}

      {targets && (
        <View style={{ gap: spacing.md }}>
          <T variant="label" muted>
            {t('nutrition.result')}
          </T>
          <T variant="hero">{targets.kcal.toLocaleString(locale)} kcal</T>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Metric small label={t('nutrition.protein')} value={String(targets.protein)} unit="g" />
            <Metric small label={t('nutrition.carbs')} value={String(targets.carbs)} unit="g" />
            <Metric small label={t('nutrition.fat')} value={String(targets.fat)} unit="g" />
          </View>
          {targets.noDeficit && <T>{t(`nutrition.noDeficit.${targets.noDeficit}`)}</T>}
        </View>
      )}
      {mode === 'auto' && allowed && (
        <Option label={t('nutrition.consent')} hint={t('nutrition.consentHint')} role="checkbox" selected={consent} onPress={() => setConsent(!consent)} />
      )}
      {(mode === 'own' || allowed) && <Button title={t('nutrition.saveGoal')} icon="checkmark" disabled={!targets || (mode === 'auto' && !consent)} onPress={save} />}
      {old && (
        <Button
          title={t('nutrition.deleteGoal')}
          variant="danger"
          onPress={() => {
            setNutritionGoal(null);
            router.back();
          }}
        />
      )}
      <T variant="small" faint>
        {t('nutrition.estimate')}
      </T>
    </Screen>
  );
}
