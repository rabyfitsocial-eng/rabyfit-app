import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BodyMap } from '@/components/BodyMap';
import { ExerciseList } from '@/components/ExerciseList';
import { Icon } from '@/components/Icon';
import { Ring } from '@/components/kit';
import { SleepSection } from '@/components/SleepSection';
import { Button, Fold, ProgressBar, Row, Screen, Section, Slashes, T } from '@/components/ui';
import { WorkoutBand } from '@/components/WorkoutBand';
import { catalogById } from '@/lib/catalog';
import { EXERCISES } from '@/lib/exercises';
import { muscleById } from '@/lib/muscles';
import { nextPlanDay } from '@/lib/planGenerator';
import { adviceToday, checkInFor, localDay, readinessLevel, readinessScore, recentMuscleLoad, type CheckIn } from '@/lib/readiness';
import { logsOn } from '@/lib/schedule';
import { sleepVsUsual } from '@/lib/sleep';
import { loadTrend } from '@/lib/training';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

const KEYS = ['form', 'sleep', 'muscles', 'load'] as const;
const editForm = () => router.push('/sheet/form');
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

function Form({ c }: { c: CheckIn }) {
  const { t, lang, colors } = useApp();
  const score = readinessScore(c);
  const avg = ((c.form + c.sleep + c.muscles + c.load) / 4).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: 2 });
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('recovery.score')} ${score}, ${t(`recovery.levels.${readinessLevel(score)}`)}. ${t('recovery.edit')}`}
        onPress={editForm}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.xl, paddingVertical: spacing.sm, opacity: pressed ? 0.7 : 1 })}
      >
        <Ring progress={score / 100} size={128} width={11}>
          <T variant="number" style={{ fontSize: 32, lineHeight: 37 }}>
            {score}
          </T>
          <T variant="label" muted>
            {t('recovery.score')}
          </T>
        </Ring>
        <View style={{ flex: 1, gap: 9 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <T variant="h2" style={{ flex: 1 }}>
              {t(`recovery.levels.${readinessLevel(score)}`)}
            </T>
            <Icon name="forward" size={18} color={colors.textMuted} />
          </View>
          {KEYS.map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <T variant="label" muted style={{ width: 78 }} numberOfLines={1}>
                {t(`recovery.${k}Short`)}
              </T>
              <Slashes done={c[k]} total={5} height={13} />
            </View>
          ))}
        </View>
      </Pressable>
      <Fold title={t('recovery.why')}>
        <T variant="small" muted>
          {t('recovery.whyText', { score, avg })}
        </T>
      </Fold>
    </View>
  );
}

/** Die Empfehlung aus der Tagesform bekommt den Hauptknopf: trainieren, leichter trainieren oder lockern. */
function Advice({ c }: { c: CheckIn }) {
  const { t, lang, logs, plan, sleep } = useApp();
  const { advice, reason } = adviceToday(c, { shortSleep: !!sleepVsUsual(sleep.entries, c.date)?.short, loadJump: loadTrend(logs).jump });
  // Heute schon trainiert? Dann keine erneute Trainingsaufforderung
  const trained = logsOn(logs, localDay()).length > 0;
  const text = trained ? t('recovery.advice.doneToday') : !plan ? t('recovery.advice.noPlan') : reason ? t(`recovery.combined.${reason}`) : t(`recovery.advice.${advice}`);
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
