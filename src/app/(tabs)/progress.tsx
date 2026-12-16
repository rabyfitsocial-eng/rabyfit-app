import { View } from 'react-native';

import { Card, LineChart, Screen, Stat, T } from '@/components/ui';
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
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB');

  return (
    <Screen title={t('progress.title')}>
      <Card>
        <T variant="label" muted>
          {t('progress.bodyweight')}
        </T>
        {last ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
              <T variant="h1">{last.kg.toFixed(1)} kg</T>
              {weights.length > 1 && (
                <T accent>
                  {diff > 0 ? '+' : ''}
                  {diff.toFixed(1)} kg
                </T>
              )}
            </View>
            <LineChart values={weights.slice(-30).map((w) => w.kg)} />
          </>
        ) : (
          <T muted>{t('progress.noWeight')}</T>
        )}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row' }}>
          <Stat label={t('progress.workouts')} value={String(logs.length)} />
          <Stat label={t('progress.volume')} value={`${Math.round(volume / 1000)} t`} />
        </View>
      </Card>

      <Card>
        <T variant="label" muted>
          {t('progress.prs')}
        </T>
        {prs.length === 0 ? (
          <T muted>{t('progress.noPrs')}</T>
        ) : (
          prs.map((pr) => (
            <View key={pr.exerciseId} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T style={{ flex: 1 }}>{exerciseById(pr.exerciseId)?.name[lang]}</T>
              <T variant="h3" accent>
                {pr.weight} kg × {pr.reps}
              </T>
            </View>
          ))
        )}
      </Card>

      {logs.length > 0 && (
        <Card>
          <T variant="label" muted>
            {t('progress.history')}
          </T>
          {logs.slice(0, 10).map((l) => (
            <View key={l.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T>{plan?.days.find((d) => d.id === l.dayId)?.title[lang] ?? '—'}</T>
              <T muted>
                {fmtDate(l.date)} · {l.durationMin} {t('common.min')}
              </T>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
