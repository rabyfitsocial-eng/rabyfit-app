import { View } from 'react-native';

import { FEATURES } from '@/config/features';
import { AreaChart, Card, Divider, Metric, Screen, Section, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { personalRecords, totalVolume } from '@/lib/stats';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Progress() {
  const { t, lang, weights, logs, plan } = useApp();
  const prs = personalRecords(logs);
  const volume = logs.reduce((s, l) => s + totalVolume(l), 0);
  const last = weights[weights.length - 1];
  const first = weights[0];
  const diff = last && first ? last.kg - first.kg : 0;
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const fmt = (n: number, d = 1) => n.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });

  return (
    <Screen title={t('progress.title')}>
      {FEATURES.nutrition && (
        <Card style={{ gap: spacing.md }}>
          <T variant="label" muted>
            {t('progress.bodyweight')}
          </T>
          {last ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
                <T variant="hero">{fmt(last.kg)}</T>
                <T muted>kg</T>
                <View style={{ flex: 1 }} />
                {weights.length > 1 && (
                  <T variant="numberSm" accent>
                    {diff > 0 ? '+' : ''}
                    {fmt(diff)}
                  </T>
                )}
              </View>
              {weights.length > 1 ? (
                <AreaChart values={weights.slice(-30).map((w) => w.kg)} />
              ) : (
                <T variant="small" muted>
                  {t('progress.noWeight')}
                </T>
              )}
            </>
          ) : (
            <T muted>{t('progress.noWeight')}</T>
          )}
        </Card>
      )}

      <Card style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
        <Metric label={t('progress.workouts')} value={String(logs.length)} />
        <Divider vertical />
        <Metric label={t('progress.volume')} value={fmt(volume / 1000)} unit="t" />
      </Card>

      <Section title={t('progress.prs')}>
        {prs.length === 0 ? (
          <T muted>{t('progress.noPrs')}</T>
        ) : (
          <Card style={{ gap: 0, paddingVertical: spacing.sm }}>
            {prs.map((pr, i) => (
              <View key={pr.exerciseId}>
                {i > 0 && <Divider />}
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md }}>
                  <T variant="h3" style={{ flex: 1 }}>
                    {exerciseById(pr.exerciseId)?.name[lang]}
                  </T>
                  <T variant="numberSm" accent>
                    {pr.weight} kg × {pr.reps}
                  </T>
                </View>
              </View>
            ))}
          </Card>
        )}
      </Section>

      {logs.length > 0 && (
        <Section title={t('progress.history')}>
          <Card style={{ gap: 0, paddingVertical: spacing.sm }}>
            {logs.slice(0, 10).map((l, i) => (
              <View key={l.id}>
                {i > 0 && <Divider />}
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.md }}>
                  <T variant="label" muted style={{ width: 56 }}>
                    {fmtDate(l.date)}
                  </T>
                  <T variant="h3" style={{ flex: 1 }}>
                    {plan?.days.find((d) => d.id === l.dayId)?.title[lang] ?? '—'}
                  </T>
                  <T variant="small" muted>
                    {l.durationMin} {t('common.min')}
                  </T>
                </View>
              </View>
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
