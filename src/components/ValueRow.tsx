import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { PeriodBars } from '@/components/PeriodBars';
import { T } from '@/components/ui';
import type { Period } from '@/lib/progress';
import { trendOf, type Metric } from '@/lib/trends';
import { useTrend } from '@/lib/useTrend';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Ein Basis-Wert mit kleinem Diagramm. Antippen öffnet den Verlauf. */
export function ValueRow({ metric, period }: { metric: Metric; period: Period }) {
  const { t, colors } = useApp();
  const { values, format, max } = useTrend(metric);
  const trend = trendOf(metric, values, period, todayKey());
  const name = t(`trend.${metric}.title`);
  const text = trend.value === null ? t('trend.none') : `${metric === 'training' ? '' : 'Ø '}${format(trend.value)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${text}`}
      onPress={() => (metric === 'sleep' ? router.push('/sleep') : router.push({ pathname: '/trend/[metric]', params: { metric, period } }))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 64, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h3">{name}</T>
        <T variant="small" muted>
          {text}
        </T>
      </View>
      <View style={{ width: 128 }}>
        <PeriodBars height={40} max={max} bars={trend.buckets.map((b) => ({ start: b.start, main: b.value, label: '', a11y: '' }))} />
      </View>
      <Icon name="forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}
