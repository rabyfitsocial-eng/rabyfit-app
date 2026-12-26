import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { Icon, type Glyph } from '@/components/Icon';
import { Ring } from '@/components/kit';
import { NoPlanCard } from '@/components/NoPlanCard';
import { NoticeCard } from '@/components/NoticeCard';
import { OpenWorkoutCard } from '@/components/OpenWorkoutCard';
import { Button, Row, Screen, T } from '@/components/ui';
import { ThumbRow, WorkoutBand } from '@/components/WorkoutBand';
import { FEATURES } from '@/config/features';
import { exerciseById } from '@/lib/exercises';
import { haptic } from '@/lib/haptic';
import { entriesFor, targetsFor, total } from '@/lib/nutrition';
import { isDeloadWeek, nextPlanDay } from '@/lib/planGenerator';
import { checkInFor, readinessScore } from '@/lib/readiness';
import { isPlannedDay, logsOn } from '@/lib/schedule';
import { formatSleep, mainOn, totalOn } from '@/lib/sleep';
import { lastSetsFor, logsThisWeek, weekStreak } from '@/lib/stats';
import { suggestNext } from '@/lib/training';
import type { PlanDay, WorkoutLog } from '@/lib/types';
import { doneSets } from '@/lib/workoutDraft';
import { todayKey, useApp } from '@/state/AppState';
import { useWorkoutDraft } from '@/state/storage';
import { useAdvice } from '@/state/useAdvice';
import { spacing } from '@/theme/colors';

/** Startseite: sofort trainieren, Essen erfassen oder Erholung eintragen. Alles andere liegt eine Ebene tiefer. */
export default function Today() {
  const { t, lang, plan, profile, logs, checkins, settings, nutrition, sleep } = useApp();
  const adviceFor = useAdvice();
  const draft = useWorkoutDraft();
  const reduced = useReducedMotion();
  if (!profile) return null;

  const today = todayKey();
  // Ein angefangenes Training hat Vorrang: Dann ist „Weitertrainieren“ der Hauptknopf
  const unfinished = !!draft && doneSets(draft) > 0 && !logs.some((l) => l.id === draft.id);
  const checkIn = checkInFor(checkins);
  const score = checkIn ? readinessScore(checkIn) : null;
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const num = (n: number) => Math.round(n).toLocaleString(locale);

  const eaten = total(entriesFor(nutrition.diary, today));
  const target = targetsFor(profile, nutrition.goal);
  const week = logsThisWeek(logs).length;
  const goal = plan?.days.length ?? 0;
  const streak = weekStreak(logs);
  const slept = totalOn(sleep.entries, today).total;
  const night = mainOn(sleep.entries, today);

  return (
    <Screen area={t('tabs.today')}>
      <NoticeCard />
      <Animated.View entering={reduced ? undefined : FadeInDown.duration(260)}>{unfinished ? <OpenWorkoutCard /> : plan ? <Training /> : <NoPlanCard />}</Animated.View>

      <View style={{ flexDirection: 'row' }}>
        {/* In den Einstellungen abschaltbar */}
        {plan && settings.vision !== false && <Quick icon="vision" title="Vision" hint={t('today.visionHint')} onPress={() => router.push('/sheet/vision')} />}
        {FEATURES.nutrition && <Quick icon="camera" title="Food Scan" hint={t('today.foodHint')} onPress={() => router.push('/sheet/food')} />}
        <Quick
          icon="pulse"
          progress={score === null ? undefined : score / 100}
          title={t('today.readinessTile')}
          hint={checkIn ? `${score}, ${t(`recovery.status.${adviceFor(checkIn).advice}`)}` : t('today.formHint')}
          onPress={() => router.push('/sheet/form')}
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Row
          lead={
            <Ring progress={goal ? week / goal : 0} size={56} width={6}>
              <T variant="numberSm" style={{ fontSize: 14 }}>
                {goal ? `${week}/${goal}` : week}
              </T>
            </Ring>
          }
          title={t('today.yourWeek')}
          hint={[
            !goal ? null : week >= goal ? t('today.weekDone') : t(goal - week === 1 ? 'today.weekLeftOne' : 'today.weekLeft', { n: goal - week }),
            streak > 1 ? t('today.streakText', { n: streak }) : null,
          ]
            .filter(Boolean)
            .join(' ')}
          onPress={() => router.push('/sheet/week')}
        />
        <Row
          lead={<Lead icon="moon" />}
          title={slept ? `${t('sleep.title')} ${formatSleep(slept)}` : t('sleep.add')}
          hint={night ? [night.from && night.to ? `${night.from} – ${night.to}` : null, night.quality ? t(`sleep.quality.${night.quality}`) : null].filter(Boolean).join(', ') || undefined : t('today.sleepHint')}
          onPress={() => router.push(night ? '/sleep' : '/sheet/sleep')}
        />
        {FEATURES.nutrition && (
          <Row
            lead={
              <Ring progress={target ? eaten.kcal / target.kcal : 0} size={56} width={6}>
                <Icon name="food" size={20} />
              </Ring>
            }
            title={target ? t('today.kcalOf', { n: num(eaten.kcal), total: num(target.kcal) }) : eaten.kcal ? `${num(eaten.kcal)} kcal` : t('nutrition.title')}
            hint={
              !eaten.kcal
                ? t('nutrition.todo')
                : target && target.protein > eaten.protein
                  ? t('today.proteinLeft', { n: num(eaten.protein), left: num(target.protein - eaten.protein) })
                  : t('today.protein', { n: num(eaten.protein) })
            }
            onPress={() => router.push('/nutrition')}
          />
        )}
      </View>
    </Screen>
  );
}

const start = (day: PlanDay) => router.push({ pathname: '/workout/[day]', params: { day: day.id } });

/** Dein Training heute: starten, erledigt oder Ruhetag. Der Hauptknopf steht immer frei unter der Fläche. */
function Training() {
  const { t, lang, plan, logs } = useApp();
  if (!plan) return null;
  const today = todayKey();
  const next = nextPlanDay(plan, logs);
  const log = logsOn(logs, today)[0];
  const planned = isPlannedDay(plan, logs, today, today);

  if (log)
    return (
      <View style={{ gap: spacing.sm }}>
        <Done log={log} />
        <Row icon="training" title={next.title[lang]} hint={t('today.nextWorkout')} onPress={() => start(next)} />
      </View>
    );
  if (planned || logsThisWeek(logs).length < plan.days.length) return <Next day={next} due={planned} />;
  return (
    <View style={{ gap: spacing.lg }}>
      <WorkoutBand label={t('today.restDay')} title={t('today.loosen')} meta={[{ icon: 'clock', text: t('today.minutes', { n: 5 }) }]} note={t('today.loosenText')} figure={['mob_lunge_rot']} height={132} />
      <View style={{ gap: spacing.sm }}>
        <Button icon="play" title={t('today.loosenStart')} onPress={() => router.push('/office-break')} />
        <Row icon="training" title={next.title[lang]} hint={t('today.extraWorkout')} onPress={() => start(next)} />
      </View>
    </View>
  );
}

function Next({ day, due }: { day: PlanDay; due: boolean }) {
  const { t, lang, plan, profile, logs } = useApp();
  // Höchstens ein Hinweis: leichte Woche, Anpassung im Plan oder die erste Übung, die heute schwerer wird
  const step = day.exercises.map((e) => ({ e, s: suggestNext(e, lastSetsFor(logs, e.exerciseId)) })).find(({ s }) => s.reason !== 'first' && s.reason !== 'hold');
  const hint =
    plan && profile && isDeloadWeek(plan, profile)
      ? t('today.deload')
      : (day.note?.[lang] ?? (step ? t(`today.step.${step.s.reason}`, { name: exerciseById(step.e.exerciseId)?.name[lang] ?? '' }) : null));
  return (
    <View style={{ gap: spacing.lg }}>
      <WorkoutBand
        label={t(due ? 'today.todayWorkout' : 'today.nextWorkout')}
        title={day.title[lang]}
        meta={[{ icon: 'clock', text: `${t('today.minutes', { n: day.minutes })} · ${t('today.exercises', { count: day.exercises.length })}` }]}
        note={hint ?? undefined}
        figure={day.exercises.map((e) => e.exerciseId)}
        height={164}
      >
        <ThumbRow ids={day.exercises.map((e) => e.exerciseId)} onPress={(id) => router.push({ pathname: '/sheet/exercise', params: { id, day: day.id } })} />
      </WorkoutBand>
      <Button icon="play" title={t('today.start')} onPress={() => start(day)} />
    </View>
  );
}

function Done({ log }: { log: WorkoutLog }) {
  const { t, lang, plan } = useApp();
  const all = log.exercises.flatMap((e) => e.sets);
  const ids = log.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => e.exerciseId);
  return (
    <View style={{ gap: spacing.lg }}>
      <WorkoutBand
        label={t('today.doneToday')}
        title={plan?.days.find((d) => d.id === log.dayId)?.title[lang] ?? t('tabs.training')}
        meta={[
          { icon: 'clock', text: t('today.minutes', { n: log.durationMin }) },
          { icon: 'check', text: t('today.setsOf', { done: all.filter((s) => s.done).length, total: all.length }) },
        ]}
        figure={ids}
        height={132}
      />
      <Button icon="list" title={t('today.viewLog')} onPress={() => router.push({ pathname: '/sheet/log', params: { id: log.id } })} />
    </View>
  );
}

function Lead({ icon }: { icon: Glyph }) {
  const { colors } = useApp();
  return (
    <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={27} color={colors.accentText} />
    </View>
  );
}

function Quick({ icon, title, hint, progress, onPress }: { icon: Glyph; title: string; hint: string; progress?: number; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable accessibilityRole="button" onPress={() => {
        haptic.tick();
        onPress();
      }} style={({ pressed }) => ({ flex: 1, gap: 2, paddingRight: spacing.sm, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ height: 34, justifyContent: 'center' }}>{progress === undefined ? <Icon name={icon} size={27} color={colors.accentText} /> : <Ring progress={progress} size={28} width={4} />}</View>
      <T variant="h3" numberOfLines={1}>
        {title}
      </T>
      <T variant="label" muted numberOfLines={2}>
        {hint}
      </T>
    </Pressable>
  );
}
