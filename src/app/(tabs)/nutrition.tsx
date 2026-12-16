import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Card, Ring, Screen, Stat, T } from '@/components/ui';
import { nutritionTargets } from '@/lib/planGenerator';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Nutrition() {
  const { t, colors, profile, water } = useApp();
  if (!profile) return null;
  const n = nutritionTargets(profile);
  const waterMl = water.date === todayKey() ? water.ml : 0;

  return (
    <Screen title={t('nutrition.title')}>
      <Card>
        <T variant="label" muted>
          {t('nutrition.targets')}
        </T>
        <T variant="h1">{n.kcal} kcal</T>
        <View style={{ flexDirection: 'row' }}>
          <Stat label={t('nutrition.protein')} value={`${n.protein} g`} />
          <Stat label={t('nutrition.carbs')} value={`${n.carbs} g`} />
          <Stat label={t('nutrition.fat')} value={`${n.fat} g`} />
        </View>
        <T variant="small" muted>
          {t('nutrition.estimate')}
        </T>
      </Card>
      <Card style={{ alignItems: 'center' }}>
        <Ring size={110} stroke={10} progress={waterMl / n.waterMl} label={t('nutrition.water')} value={`${waterMl} / ${n.waterMl} ml`} />
      </Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Ionicons name="camera-outline" size={28} color={colors.accentText} />
        <T muted style={{ flex: 1 }}>
          {t('nutrition.soon')}
        </T>
      </Card>
    </Screen>
  );
}
