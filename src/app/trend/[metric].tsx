import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Segmented } from '@/components/kit';
import { PeriodBars } from '@/components/PeriodBars';
import { PeriodNav, useBarLabel, useDayFormat } from '@/components/PeriodNav';
import { Button, Metric as Figure, Row, Screen, Section, T } from '@/components/ui';
import type { Period } from '@/lib/progress';
import { METRICS, trendOf, type Metric } from '@/lib/trends';
import { useTrend } from '@/lib/useTrend';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

const PERIODS: Period[] = ['week', 'month', 'year'];
/** Wo der Wert eingetragen wird */
const ENTER = { form: '/sheet/form', training: '/training', kcal: '/nutrition', water: '/nutrition' } as const;

export default function TrendPage() {
  const { metric, period } = useLocalSearchParams<{ metric: string; period?: string }>();
  const m = METRICS.find((x) => x === metric);
  // Schlaf hat eine eigene Seite mit Einträgen und Qualität
  if (!m || m === 'sleep') return <Redirect href={m ? '/sleep' : '/progress'} />;
  return <TrendView key={m} metric={m} first={PERIODS.find((p) => p === period) ?? 'week'} />;
}

function TrendView({ metric, first }: { metric: Exclude<Metric, 'sleep'>; first: Period }) {
  const { t } = useApp();
  const fmt = useDayFormat();
  const today = todayKey();
  const [period, setPeriod] = useState<Period>(first);
  const [anchor, setAnchor] = useState(today);
  const [picked, setPicked] = useState<string | null>(null);
  const label = useBarLabel(period);
  const { values, format, goal, max } = useTrend(metric);
  const trend = trendOf(metric, values, period, anchor);
  const show = (p: Period, day: string) => {
    setPeriod(p);
    setAnchor(day);
    setPicked(null);
  };
  const long = (d: string) => fmt(d, period === 'year' ? { month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' });
  const oldest = [...values.keys()].reduce((a, b) => (b < a ? b : a), today);
  const shown = picked ? values.get(picked) : (trend.value ?? undefined);
  const summed = metric === 'training';
  // Training hat keinen sinnvollen Tagesdurchschnitt: Ruhetage gehören dazu
  const line = goal && period !== 'year' ? goal : summed ? null : trend.value;
  const rows = trend.buckets.filter((b) => b.days > 0).reverse();

  return (
    <Screen
      title={t(`trend.${metric}.title`)}
      showHeaderActions={false}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/progress'))}
      bar={<Segmented items={PERIODS.map((p) => ({ key: p, label: t(`progress.period.${p}`) }))} value={period} onChange={(p) => show(p, picked ?? (anchor > today ? today : anchor))} />}
    >
      <PeriodNav period={period} start={trend.start} end={trend.end} oldest={oldest} onMove={(d) => show(period, d)} />
      <View style={{ gap: spacing.lg }}>
        <Figure
          value={shown === undefined ? '–' : format(shown)}
          label={picked ? long(picked) : t(summed ? (trend.days === 1 ? 'trend.sumOne' : 'trend.sum') : trend.days === 1 ? 'trend.averageOne' : 'trend.average', { n: trend.days })}
        />
        <PeriodBars
          max={max}
          average={trend.days ? line : null}
          selected={picked}
          onSelect={(d) => (period === 'year' ? show('month', d) : setPicked(d === picked ? null : d))}
          bars={trend.buckets.map((b) => ({ start: b.start, main: b.value, label: label(b.start), a11y: `${long(b.start)}: ${b.days ? format(b.value) : t('sleep.none')}` }))}
        />
        <T variant="small" muted>
          {trend.days === 0 ? t('sleep.empty') : period === 'year' ? t('sleep.tapMonth') : line === null ? t('trend.tapDay') : goal ? t('trend.goalLine', { n: format(goal) }) : t('sleep.lineHint')}
        </T>
        <Button icon={metric === 'training' ? 'training' : 'plus'} title={t(`trend.${metric}.enter`)} onPress={() => router.push(ENTER[metric])} />
      </View>
      {rows.length > 0 && (
        <Section title={t(period === 'year' ? 'trend.months' : 'trend.days')}>
          <View>
            {rows.map((b) => (
              <Row key={b.start} title={fmt(b.start, period === 'year' ? { month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' })} value={format(b.value)} />
            ))}
          </View>
        </Section>
      )}
      <T variant="label" faint>
        {t('trend.note')}
      </T>
    </Screen>
  );
}
