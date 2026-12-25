import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Segmented } from '@/components/kit';
import { SleepBars } from '@/components/SleepBars';
import { Button, IconButton, Metric, Row, Screen, Section, T } from '@/components/ui';
import { shiftDay } from '@/lib/nutrition';
import { entriesOn, formatSleep, mainOn, periodOf, summarizeSleep, totalOn, type SleepEntry, type SleepPeriod } from '@/lib/sleep';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

const PERIODS: SleepPeriod[] = ['week', 'month', 'year'];

const leave = () => (router.canGoBack() ? router.back() : router.replace('/recovery'));

/** Schlafverlauf: Tageswerte, Durchschnitt für Woche, Monat und Jahr, alle Einträge */
export default function SleepHistory() {
  const { t, lang, colors, sleep, clearSleep } = useApp();
  const today = todayKey();
  const [period, setPeriod] = useState<SleepPeriod>('week');
  /** Irgendein Tag im gezeigten Zeitraum */
  const [anchor, setAnchor] = useState(today);
  const [day, setDay] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const all = sleep.entries;
  const sum = useMemo(() => summarizeSleep(all, period, anchor), [all, period, anchor]);

  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, o);
  const show = (p: SleepPeriod, d: string) => {
    setPeriod(p);
    setAnchor(d);
    setDay(null);
  };
  const oldest = all[all.length - 1]?.day ?? today;
  const current = periodOf(period, today).start === sum.start;
  const name =
    period === 'week'
      ? current
        ? t('sleep.thisWeek')
        : `${fmt(sum.start, { day: 'numeric', month: 'short' })} – ${fmt(sum.end, { day: 'numeric', month: 'short' })}`
      : period === 'month'
        ? fmt(sum.start, { month: 'long', year: 'numeric' })
        : sum.start.slice(0, 4);

  const bars = sum.buckets.map((b) => {
    const n = Number(b.start.slice(8));
    return {
      ...b,
      label: period === 'week' ? fmt(b.start, { weekday: 'short' }).replace('.', '').slice(0, 2) : period === 'year' ? fmt(b.start, { month: 'narrow' }) : n % 7 === 1 ? String(n) : '',
      a11y: `${fmt(b.start, period === 'year' ? { month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' })}: ${b.main + b.extra ? formatSleep(b.main + b.extra) : t('sleep.none')}`,
    };
  });
  const listed = day ? entriesOn(all, day) : sum.buckets.flatMap((b) => entriesOn(all, b.start)).sort((a, b) => b.day.localeCompare(a.day));
  const hasExtra = sum.buckets.some((b) => b.extra > 0);
  const target = day ?? today;

  return (
    <Screen
      title={t('sleep.title')}
      showHeaderActions={false}
      onBack={leave}
      bar={<Segmented items={PERIODS.map((p) => ({ key: p, label: t(`progress.period.${p}`) }))} value={period} onChange={(p) => show(p, day ?? (current ? today : anchor))} />}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        {sum.start > oldest ? <IconButton icon="chevron-back" label={t('sleep.prev')} onPress={() => show(period, shiftDay(sum.start, -1))} /> : <View style={{ width: 22 }} />}
        <T variant="h3">{name}</T>
        {current ? <View style={{ width: 22 }} /> : <IconButton icon="chevron-forward" label={t('sleep.next')} onPress={() => show(period, shiftDay(sum.end, 1))} />}
      </View>

      <View style={{ gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 3 }}>
            <Metric
              label={day ? fmt(day, { weekday: 'short', day: 'numeric', month: 'long' }) : t(sum.days === 1 ? 'sleep.averageOne' : 'sleep.average', { n: sum.days })}
              value={day ? formatSleep(totalOn(all, day).total) : sum.average === null ? '–' : formatSleep(sum.average)}
          />
          </View>
          {!day && sum.quality !== null && (
            <View style={{ flex: 2, gap: 4 }}>
              <T variant="number" numberOfLines={1} style={{ fontSize: 20 }}>
                {t(`sleep.quality.${Math.round(sum.quality)}`)}
              </T>
              <T variant="label" muted>
                {t('sleep.averageQuality')}
              </T>
            </View>
          )}
        </View>
        <SleepBars bars={bars} average={sum.average} selected={day} onSelect={(d) => (period === 'year' ? show('month', d) : setDay(d === day ? null : d))} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
          {(hasExtra ? (['main', 'extra'] as const) : []).map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ width: 12, height: 12, backgroundColor: k === 'main' ? colors.accent : colors.textMuted }} />
              <T variant="small" muted>
                {t(k === 'main' ? 'sleep.kind.main' : 'sleep.extraLegend')}
              </T>
            </View>
          ))}
          <T variant="small" muted>
            {t(period === 'year' ? 'sleep.tapMonth' : 'sleep.lineHint')}
          </T>
        </View>
        <Button icon="plus" title={t(mainOn(all, target) ? 'sleep.addMore' : 'sleep.add')} onPress={() => router.push({ pathname: '/sleep/entry', params: { day: target } })} />
      </View>

      {period !== 'year' && (
        <Section title={t('sleep.entries')}>
          {listed.length === 0 ? (
            <T muted>{t(day ? 'sleep.emptyDay' : 'sleep.empty')}</T>
          ) : (
            <View>
              {listed.map((e) => (
                <EntryRow key={e.id} e={e} title={day ? t(`sleep.kind.${e.kind}`) : `${fmt(e.day, { weekday: 'short', day: 'numeric', month: 'short' })}${e.kind === 'main' ? '' : `, ${t(`sleep.kind.${e.kind}`)}`}`} />
              ))}
            </View>
          )}
        </Section>
      )}

      <View style={{ gap: spacing.md }}>
        <T variant="label" faint>
          {t('sleep.disclaimer')}
        </T>
        {sleep.consentAt &&
          (confirm ? (
            <View>
              <T>{t('sleep.clearConfirm')}</T>
              <Button
                title={t('sleep.clearYes')}
                variant="danger"
                onPress={() => {
                  clearSleep();
                  leave();
                }}
              />
              <Button title={t('common.cancel')} variant="ghost" onPress={() => setConfirm(false)} />
            </View>
          ) : (
            <Button title={t('sleep.clear')} variant="danger" onPress={() => setConfirm(true)} />
          ))}
      </View>
    </Screen>
  );
}

function EntryRow({ e, title }: { e: SleepEntry; title: string }) {
  const { t } = useApp();
  const hint = [e.from && e.to ? `${e.from} – ${e.to}` : null, e.quality ? t(`sleep.quality.${e.quality}`) : null, e.wakeups ? t('sleep.wokeUp', { n: e.wakeups }) : null, e.awakeMin ? t('sleep.awakeFor', { n: e.awakeMin }) : null];
  return <Row title={title} hint={hint.filter(Boolean).join(', ') || undefined} value={formatSleep(e.minutes)} onPress={() => router.push({ pathname: '/sleep/entry', params: { id: e.id } })} />;
}
