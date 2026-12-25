import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AreaBars } from '@/components/AreaBars';
import { FEATURES } from '@/config/features';
import { TrendLine, WorkoutBars } from '@/components/Charts';
import { ExerciseThumb, Ring, Segmented } from '@/components/kit';
import { AreaChart, Band, Button, Card, Divider, Fold, Metric, Row, Screen, Section, Slashes, T } from '@/components/ui';
import { ValueRow } from '@/components/ValueRow';
import { WorkoutBand } from '@/components/WorkoutBand';
import { MUSCLE_GROUPS } from '@/lib/muscles';
import { nextPlanDay } from '@/lib/planGenerator';
import { localDay } from '@/lib/readiness';
import { loadTrend, setsPerMuscleSplit, weekStart } from '@/lib/training';
import { AREAS } from '@/lib/areas';
import { exerciseById } from '@/lib/exercises';
import { bestGain, gainSeries, summarize, workoutsPerWeek, type Period } from '@/lib/progress';
import { personalRecords } from '@/lib/stats';
import { METRICS } from '@/lib/trends';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Progress() {
  const { t, lang, weights, logs, plan, checkins, colors } = useApp();
  const volume = useMemo(() => {
    const ws = weekStart();
    return Object.entries(setsPerMuscleSplit(logs, ws, new Date(ws.getTime() + 7 * 86400000))).sort(
      (a, b) => b[1].direct + b[1].indirect - (a[1].direct + a[1].indirect),
    );
  }, [logs]);
  const load = useMemo(() => loadTrend(logs), [logs]);
  const [period, setPeriod] = useState<Period>('week');
  const sum = useMemo(() => summarize(logs, checkins, period), [logs, checkins, period]);
  const prs = personalRecords(logs);
  const gain = useMemo(() => bestGain(logs), [logs]);
  const last = weights[weights.length - 1];
  const first = weights[0];
  const diff = last && first ? last.kg - first.kg : 0;
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' }).replace(' ', '\u00A0');
  const fmt = (n: number, d = 1) => n.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });

  const now = new Date();
  const labels = sum.buckets.map((b) => {
    if (period === 'week') return b.start.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '').slice(0, 2);
    if (period === 'month') return `${b.start.getDate()}.`;
    return b.start.toLocaleDateString(locale, { month: 'narrow' });
  });
  const highlight =
    period === 'week'
      ? (now.getDay() + 6) % 7
      : period === 'month'
        ? sum.buckets.findIndex((b, i) => {
            const next = sum.buckets[i + 1]?.start ?? sum.end;
            return now >= b.start && now < next;
          })
        : now.getMonth();
  const totalSets = AREAS.reduce((a, k) => a + sum.sets[k], 0);
  const next = plan && nextPlanDay(plan, logs);
  const delta = sum.workouts - sum.previousWorkouts;

  const record = (pr: (typeof prs)[number]) =>
    pr.weight > 0 ? `${fmt(pr.weight, pr.weight % 1 ? 1 : 0)} kg × ${pr.reps}` : exerciseById(pr.exerciseId)?.timed ? `${pr.reps} s` : `${pr.reps} ${t('workout.reps')}`;
  const goal = plan?.days.length ?? 0;
  const trained = logs.some((l) => localDay(new Date(l.date)) === localDay());
  const start = () => next && router.push({ pathname: '/workout/[day]', params: { day: next.id } });
  const series = gain ? gainSeries(logs, gain) : [];
  const unit = gain?.kind === 'weight' ? ' kg' : gain?.kind === 'seconds' ? ' s' : ` ${t('workout.reps')}`;
  const val = (n: number) => `${fmt(n, n % 1 ? 1 : 0)}${unit}`;
  const weeks = workoutsPerWeek(logs);

  return (
    <Screen
      area={t('tabs.progress')}
      bar={<Segmented items={(['week', 'month', 'year'] as Period[]).map((p) => ({ key: p, label: t(`progress.period.${p}`) }))} value={period} onChange={setPeriod} />}
    >
      {/* Größte Steigerung der letzten 8 Wochen, nur wenn es eine gibt */}
      {gain ? (
        <Band>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1, gap: 3 }}>
              <T variant="label" accent>
                {t('progress.gainShort')}
              </T>
              <T variant="number" style={{ fontSize: 36, lineHeight: 42 }}>
                +{val(gain.delta)}
              </T>
              <T variant="small" muted>
                {t('progress.gainOf', { name: exerciseById(gain.exerciseId)?.name[lang] ?? '', date: fmtDate(gain.since) })}
              </T>
            </View>
            <ExerciseThumb id={gain.exerciseId} raised width={92} height={92} />
          </View>
          {series.length > 1 && (
            <View>
              <TrendLine values={series} label={t('progress.fromTo', { from: val(series[0]), to: val(series[series.length - 1]) })} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T variant="label" muted>
                  {val(series[0])}
                </T>
                <T variant="label" muted>
                  {t('progress.last', { n: val(series[series.length - 1]) })}
                </T>
              </View>
            </View>
          )}
        </Band>
      ) : (
        <WorkoutBand
          label={t('progress.noGain')}
          title={t(logs.length ? 'progress.keepGoing' : 'progress.startTitle')}
          meta={[]}
          note={t(logs.length ? 'progress.keepGoingText' : 'progress.start')}
          figure={next ? next.exercises.map((e) => e.exerciseId) : ['goblet_squat']}
          height={150}
        >
          {next && !trained && <Button icon="play" title={t('progress.nextWorkout')} onPress={start} />}
        </WorkoutBand>
      )}

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
          {period === 'week' && goal > 0 ? (
            <Ring progress={sum.workouts / goal} size={76} width={7} label={`${t('progress.workouts')}: ${sum.workouts} / ${goal}`}>
              <T variant="numberSm">
                {sum.workouts}/{goal}
              </T>
            </Ring>
          ) : (
            <Metric label={t('progress.workouts')} value={String(sum.workouts)} />
          )}
          <Metric label={t('progress.minutes')} value={String(sum.minutes)} />
          <Metric label={t('progress.setsLabel')} value={String(totalSets)} />
          <Metric label={t('progress.activeDays')} value={String(sum.activeDays)} />
        </View>
        <T variant="small" muted>
          {sum.workouts === 0 && sum.previousWorkouts === 0
            ? t(`progress.compare.none.${period}`)
            : delta > 0
              ? t(`progress.compare.more.${period}`, { n: delta })
              : delta < 0
                ? t(`progress.compare.less.${period}`, { n: -delta })
                : t(`progress.compare.same.${period}`)}
        </T>
        {gain && next && !trained && <Row icon="play" title={t('progress.nextWorkout')} hint={next.title[lang]} onPress={start} />}
      </View>

      {FEATURES.quickAdd && (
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

      <Section title={t('trend.title')}>
        <View>
          {METRICS.filter((m) => FEATURES.nutrition || (m !== 'kcal' && m !== 'water')).map((m) => (
            <ValueRow key={m} metric={m} period={period} />
          ))}
        </View>
      </Section>

      {logs.length > 0 && (
        <Section
          title={t('progress.perWeek')}
          action={
            goal > 0 ? (
              <T variant="small" muted>
                {t('progress.weekGoal', { n: goal })}
              </T>
            ) : undefined
          }
        >
          <WorkoutBars
            goal={goal}
            items={weeks.map((w, i) => ({
              n: w.n,
              label: i === weeks.length - 1 ? t('progress.now') : `${w.start.getDate()}.${w.start.getMonth() + 1}.`,
              a11y: `${w.start.toLocaleDateString(locale, { day: 'numeric', month: 'long' })}: ${w.n}`,
            }))}
          />
        </Section>
      )}

      {prs.length > 0 && (
        <Section title={t('progress.prs')}>
          <View>
            {prs.slice(0, 3).map((pr) => (
              <Record key={pr.exerciseId} id={pr.exerciseId} value={record(pr)} />
            ))}
            {prs.length > 3 && (
              <Fold title={t('progress.allPrs')} value={String(prs.length)}>
                <View>
                  {prs.slice(3).map((pr) => (
                    <Record key={pr.exerciseId} id={pr.exerciseId} value={record(pr)} />
                  ))}
                </View>
              </Fold>
            )}
          </View>
        </Section>
      )}

      {/* Einzelheiten nur auf Wunsch */}
      <View>
        <Fold title={t('progress.areasTitle')}>
        <View style={{ gap: spacing.lg }}>
          <AreaBars buckets={sum.buckets} labels={labels} highlight={highlight >= 0 ? highlight : undefined} />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {AREAS.map((a) => (
              <View key={a} style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Slashes done={1} total={1} height={13} color={colors[a]} />
                  <T variant="label" muted numberOfLines={1}>
                    {t(`progress.area.${a}`)}
                  </T>
                </View>
                <T variant="numberSm">{sum.sets[a]}</T>
                <T variant="small" faint>
                  {totalSets ? `${Math.round((sum.sets[a] / totalSets) * 100)} %` : '–'}
                </T>
              </View>
            ))}
          </View>
        </View>
        </Fold>
        <Fold title={t('steer.volumeTitle')}>
          <View style={{ gap: volume.length ? 0 : spacing.md }}>
            {volume.length === 0 ? (
              <T variant="small" muted>
                {t('steer.volumeEmpty')}
              </T>
            ) : (
              volume.map(([m, n]) => (
                <Row
                  key={m}
                  title={MUSCLE_GROUPS.find((g) => g.id === m)?.name[lang] ?? m}
                  value={`${fmt(n.direct, n.direct % 1 ? 1 : 0)} ${t('steer.direct')} · ${fmt(n.indirect, n.indirect % 1 ? 1 : 0)} ${t('steer.indirect')}`}
                >
                  {/* Ein Strich je direktem Satz, hell je indirektem Satz */}
                  <Slashes
                    done={Math.min(12, Math.floor(n.direct))}
                    total={Math.max(1, Math.min(12, Math.floor(n.direct + n.indirect)))}
                  />
                </Row>
              ))
            )}
            <T variant="small" faint style={{ marginBottom: spacing.xl }}>
              {t('steer.volumeHint')}
            </T>
            <T variant="h3">{t('steer.loadTitle')}</T>
            <T variant="small" muted>
              {t('steer.loadText', { now: load.thisWeek, avg: load.avg })}
            </T>
            {load.jump && (
              <T variant="small" accent>
                {t('steer.loadJump')}
              </T>
            )}
          </View>
        </Fold>

        {logs.length > 0 && (
          <Fold title={t('progress.history')}>
            <View>
              {logs.slice(0, 10).map((l) => (
                <Row
                  key={l.id}
                  title={plan?.days.find((d) => d.id === l.dayId)?.title[lang] ?? t('tabs.training')}
                  hint={`${fmtDate(l.date)}, ${l.durationMin} ${t('common.min')}`}
                  onPress={() => router.push({ pathname: '/sheet/log', params: { id: l.id } })}
                />
              ))}
            </View>
          </Fold>
        )}
        <Fold title={t('progress.more')}>
          <Card style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
            <Metric
              label={t('progress.volume')}
              value={sum.volumeKg >= 1000 ? fmt(sum.volumeKg / 1000) : String(Math.round(sum.volumeKg))}
              unit={sum.volumeKg >= 1000 ? 't' : 'kg'}
            />
            <Divider vertical />
            <Metric
              label={t('progress.avgReadiness')}
              value={sum.avgReadiness === null ? '–' : String(sum.avgReadiness)}
              unit={sum.checkIns ? t('progress.checkIns', { n: sum.checkIns }) : undefined}
            />
          </Card>
        </Fold>
      </View>
    </Screen>
  );
}

function Record({ id, value }: { id: string; value: string }) {
  const { lang } = useApp();
  return (
    <Row lead={<ExerciseThumb id={id} />} title={exerciseById(id)?.name[lang] ?? id} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id } })}>
      <T variant="numberSm" style={{ fontSize: 15 }}>
        {value}
      </T>
    </Row>
  );
}
