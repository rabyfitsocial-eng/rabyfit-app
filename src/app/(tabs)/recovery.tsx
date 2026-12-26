import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BodyMap } from '@/components/BodyMap';
import { ExerciseList } from '@/components/ExerciseList';
import { Icon } from '@/components/Icon';
import { Ring } from '@/components/kit';
import { SleepSection } from '@/components/SleepSection';
import { Button, Fold, ProgressBar, Row, Screen, Section, T } from '@/components/ui';
import { WorkoutBand } from '@/components/WorkoutBand';
import { catalogById } from '@/lib/catalog';
import { EXERCISES } from '@/lib/exercises';
import { muscleById } from '@/lib/muscles';
import { nextPlanDay } from '@/lib/planGenerator';
import { checkInFor, limiting, localDay, RATINGS, readinessScore, recentMuscleLoad, type CheckIn } from '@/lib/readiness';
import { logsOn } from '@/lib/schedule';
import type { WorkoutLog } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { useAdvice } from '@/state/useAdvice';
import { spacing } from '@/theme/colors';

const editForm = () => router.push('/sheet/form');
const trainedToday = (logs: WorkoutLog[]) => logsOn(logs, localDay()).length > 0;
const loosen = () => router.push('/office-break');

/** Recovery: Tagesform, Empfehlung für heute, zuletzt belastete Muskeln, Beweglichkeit. */
export default function Recovery() {
  const { t, lang, checkins, logs } = useApp();
  const today = checkInFor(checkins);
  const mobility = EXERCISES.filter((e) => e.pattern === 'mobility').map((e) => e.id);
  const recent = recentMuscleLoad(logs, catalogById).slice(0, 8);
  const maxLoad = Math.max(1, ...recent.map((r) => r.sets));
  const loadMap = Object.fromEntries(recent.map((r) => [r.muscle, 0.3 + (0.7 * r.sets) / maxLoad]));
  const sets = (n: number) => (n === 1 ? t('recovery.set') : t('recovery.sets', { n: n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB') }));

  return (
    <Screen area={t('tabs.recovery')}>
      {today ? (
        <Form c={today} />
      ) : (
        <WorkoutBand label={t('recovery.score')} title={t('recovery.checkTitle')} meta={[{ icon: 'clock', text: t('recovery.seconds') }]} note={t('recovery.checkNote')} figure={['mob_hip_flexor']}>
          <Button icon="pulse" title={t('recovery.enter')} onPress={editForm} />
        </WorkoutBand>
      )}
      {today && <Advice c={today} />}
      <SleepSection />

      {recent.length > 0 && (
        <Section
          title={t('recovery.recentTitle')}
          action={
            <T variant="small" muted>
              {t('recovery.days3')}
            </T>
          }
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            {(['front', 'back'] as const).map((v) => (
              <BodyMap key={v} view={v} height={212} highlight={loadMap} onSelect={(m) => router.push({ pathname: '/exercises', params: { muscle: m } })} />
            ))}
            <View style={{ flex: 1, gap: spacing.md }}>
              {recent.slice(0, 4).map((r) => (
                <View key={r.muscle} style={{ gap: 5 }}>
                  <T variant="label" numberOfLines={1}>
                    {muscleById(r.muscle)?.name[lang] ?? r.muscle}
                  </T>
                  <ProgressBar progress={r.sets / maxLoad} height={5} />
                  <T variant="label" muted>
                    {sets(r.sets)}
                  </T>
                </View>
              ))}
            </View>
          </View>
        </Section>
      )}

      <View>
        {!today && <Row icon="play" title={t('today.loosen')} hint={t('recovery.loosenHint')} onPress={loosen} />}
        <Fold title={t('areas.mobility')} value={t('today.exercises', { count: mobility.length })}>
          <ExerciseList ids={mobility} />
        </Fold>
      </View>

      <T variant="label" faint>
        {t('recovery.disclaimer')}
      </T>
    </Screen>
  );
}

/** Tagesform: zuerst, was heute passt, dann der Grund und die eigenen Angaben in Worten. Die Zahl steht klein daneben. */
function Form({ c }: { c: CheckIn }) {
  const { t, colors, logs, plan } = useApp();
  const { advice, reason } = useAdvice()(c);
  const score = readinessScore(c);
  const slow = limiting(c);
  const suggest = plan && !trainedToday(logs);
  const title = t(`recovery.${suggest ? 'headline' : 'status'}.${advice}`);
  const names = slow.map((k) => t(`recovery.${k}Short`)).join(', ');
  const why = reason
    ? t(`recovery.combined.${reason}`)
    : advice === 'train'
      ? t('recovery.why.good')
      : slow.length
        ? t('recovery.why.low', { names })
        : t('recovery.why.middle');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${why} ${t('recovery.scoreText', { score })} ${t('recovery.edit')}`}
      onPress={editForm}
      style={({ pressed }) => ({ gap: spacing.lg, paddingVertical: spacing.sm, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <Ring progress={score / 100} size={88} width={8}>
          <T variant="number" style={{ fontSize: 27, lineHeight: 32 }}>
            {score}
          </T>
        </Ring>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <T variant="h2">{title}</T>
          <T variant="small" muted>
            {why}
          </T>
        </View>
        <Icon name="forward" size={18} color={colors.textMuted} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md }}>
        {RATINGS.map((k) => (
          <View key={k} style={{ width: '50%', paddingRight: spacing.md }}>
            <T variant="label" muted>
              {t(`recovery.${k}Short`)}
            </T>
            <T variant="h3" accent={advice !== 'train' && slow.includes(k)}>
              {t(`recovery.words.${k}.${c[k]}`)}
            </T>
          </View>
        ))}
      </View>
      <T variant="label" muted>
        {t('recovery.scoreText', { score })}
      </T>
    </Pressable>
  );
}

/** Die Empfehlung aus der Tagesform bekommt den Hauptknopf: trainieren, leichter trainieren oder lockern. */
function Advice({ c }: { c: CheckIn }) {
  const { t, lang, logs, plan } = useApp();
  const { advice, reason } = useAdvice()(c);
  // Heute schon trainiert? Dann keine erneute Trainingsaufforderung
  const trained = trainedToday(logs);
  const text = trained ? t('recovery.advice.doneToday') : !plan ? t('recovery.advice.noPlan') : t(`recovery.advice.${reason ? 'oneSetLess' : advice}`);
  const upNext = plan && !trained ? nextPlanDay(plan, logs) : null;
  const next = advice !== 'recover' ? upNext : null;
  const light = advice === 'trainLighter';
  const go = (id: string, easy: boolean) => router.push({ pathname: '/workout/[day]', params: { day: id, ...(easy ? { light: '1' } : {}) } });
  return (
    <View style={{ gap: spacing.sm }}>
      {next ? (
        <WorkoutBand label={t('recovery.forToday')} title={next.title[lang]} meta={[{ icon: 'clock', text: t('today.minutes', { n: next.minutes }) }]} note={text} figure={next.exercises.map((e) => e.exerciseId)}>
          <Button
            icon="play"
            title={t(light ? 'recovery.startLight' : 'recovery.startTraining')}
            onPress={() => go(next.id, light)}
          />
        </WorkoutBand>
      ) : (
        <WorkoutBand label={t('recovery.forToday')} title={t('today.loosen')} meta={[{ icon: 'clock', text: t('today.minutes', { n: 5 }) }]} note={text} figure={['mob_hip_flexor']}>
          <Button icon="play" title={t('today.loosenStart')} onPress={loosen} />
        </WorkoutBand>
      )}
      {/* Jede Empfehlung ist nur ein Vorschlag */}
      {upNext && advice !== 'train' && <Row icon="training" title={t(light ? 'recovery.asPlanned' : 'recovery.stillLight')} hint={t('recovery.yourChoice')} onPress={() => go(upNext.id, !light)} />}
      {next && <Row icon="play" title={t('today.loosen')} hint={t('recovery.loosenHint')} onPress={loosen} />}
    </View>
  );
}
