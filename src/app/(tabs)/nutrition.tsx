import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Card, Divider, Metric, ProgressBar, Screen, Section, T } from '@/components/ui';
import { nutritionTargets } from '@/lib/planGenerator';
import { todayKey, useApp } from '@/state/AppState';
import { radius, spacing } from '@/theme/colors';

export default function Nutrition() {
  const { t, lang, colors, profile, water } = useApp();
  if (!profile) return null;
  // Körperdaten fragt Version 1 nicht ab; die Ernährung kommt als eigene Erweiterung
  const n = nutritionTargets(profile);
  if (!n) {
    return (
      <Screen title={t('nutrition.title')}>
        <T muted>{t('nutrition.soon')}</T>
      </Screen>
    );
  }
  const waterMl = water.date === todayKey() ? water.ml : 0;
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';

  return (
    <Screen eyebrow={t('nutrition.targets')} title={t('nutrition.title')}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
          <T variant="hero">{n.kcal.toLocaleString(locale)}</T>
          <T muted>kcal</T>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
          <Metric small label={t('nutrition.protein')} value={String(n.protein)} unit="g" />
          <Divider vertical />
          <Metric small label={t('nutrition.carbs')} value={String(n.carbs)} unit="g" />
          <Divider vertical />
          <Metric small label={t('nutrition.fat')} value={String(n.fat)} unit="g" />
        </View>
        <T variant="small" faint>
          {t('nutrition.estimate')}
        </T>
      </Card>

      <Section title={t('nutrition.water')}>
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
            <T variant="number">{(waterMl / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })}</T>
            <T muted>/ {(n.waterMl / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} l</T>
          </View>
          <ProgressBar progress={waterMl / n.waterMl} />
        </Card>
      </Section>

      <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center', padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' }}>
        <Ionicons name="scan-outline" size={26} color={colors.accentText} />
        <T muted style={{ flex: 1 }}>
          {t('nutrition.soon')}
        </T>
      </View>
    </Screen>
  );
}
