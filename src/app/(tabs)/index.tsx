import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type Glyph } from '@/components/Icon';
import { Ring } from '@/components/kit';
import { NoPlanCard } from '@/components/NoPlanCard';
import { NoticeCard } from '@/components/NoticeCard';
import { OpenWorkoutCard } from '@/components/OpenWorkoutCard';
import { Button, ProgressBar, Row, Screen, T } from '@/components/ui';
import { WeekStrip, type DayMark } from '@/components/WeekStrip';
import { ThumbRow, WorkoutBand } from '@/components/WorkoutBand';
import { FEATURES } from '@/config/features';
import { exerciseById } from '@/lib/exercises';
import { entriesFor, targetsFor, total } from '@/lib/nutrition';
import { isDeloadWeek, nextPlanDay } from '@/lib/planGenerator';
import { checkInFor, readinessLevel, readinessScore } from '@/lib/readiness';
import { isPlannedDay, logsOn, sessionOn } from '@/lib/schedule';
import { lastSetsFor, logsThisWeek, weekStreak } from '@/lib/stats';
import { suggestNext } from '@/lib/training';
import type { PlanDay, WorkoutLog } from '@/lib/types';
import { doneSets } from '@/lib/workoutDraft';
import { todayKey, useApp } from '@/state/AppState';
import { useWorkoutDraft } from '@/state/storage';
import { spacing } from '@/theme/colors';

export default function Today() {
  const { t, lang, plan, profile, logs, checkins, settings, nutrition } = useApp();
  const draft = useWorkoutDraft();
  const today = todayKey();
  // Ohne Auswahl gilt immer heute, auch nach Mitternacht
  const [picked, setPicked] = useState<string | null>(null);
  const mark = useCallback(
    (d: string): DayMark => (logsOn(logs, d).length ? 'done' : isPlannedDay(plan, logs, d, today) ? 'planned' : undefined),
    [logs, plan, today],
  );
  if (!profile) return null;

  const date = picked ?? today;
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

  return (
    <Screen area={t('tabs.today')}>
      <WeekStrip ahead value={date} onChange={(d) => setPicked(d === today ? null : d)} mark={mark} />
      <NoticeCard />
      {date === today && <OpenWorkoutCard />}
      {!plan ? <NoPlanCard /> : date === today && unfinished ? null : <DayBand date={date} today={today} toToday={() => setPicked(null)} />}

      <View style={{ flexDirection: 'row' }}>
        {/* In den Einstellungen abschaltbar */}
        {plan && settings.vision !== false && <Quick icon="vision" title="Vision" hint={t('today.visionHint')} onPress={() => router.push('/sheet/vision')} />}
        {FEATURES.nutrition && <Quick icon="camera" title="Food Scan" hint={t('today.foodHint')} onPress={() => router.push('/sheet/food')} />}
        <Quick
          icon="pulse"
          progress={score === null ? undefined : score / 100}
          title={t('today.readinessTile')}
          hint={score === null ? t('today.formHint') : `${score}, ${t(`recovery.levels.${readinessLevel(score)}`)}`}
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
          onPress={() => router.push('/progress')}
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

/** Was an diesem Tag ansteht: Training, erledigtes Training oder Lockerung */
function DayBand({ date, today, toToday }: { date: string; today: string; toToday: () => void }) {
  const { t, lang, plan, profile, logs } = useApp();
  if (!plan || !profile) return null;
  const next = nextPlanDay(plan, logs);
  const log = logsOn(logs, date)[0];
  const weekFull = logsThisWeek(logs).length >= plan.days.length;
  const start = (day: PlanDay) => router.push({ pathname: '/workout/[day]', params: { day: day.id } });

  if (log)
    return (
      <View style={{ gap: spacing.sm }}>
        <DoneBand log={log} isToday={date === today} />
        {date === today && <Row icon="training" title={next.title[lang]} hint={t('today.nextWorkout')} onPress={() => start(next)} />}
      </View>
    );

  if (date === today && (!weekFull || isPlannedDay(plan, logs, date, today))) return <NextBand day={next} onStart={() => start(next)} />;

  const session = date > today ? sessionOn(plan, logs, date, today) : null;
  if (session)
    return (
      <WorkoutBand label={t('today.planned')} title={session.title[lang]} meta={metaOf(session, t)} figure={session.exercises.map((e) => e.exerciseId)}>
        <View style={{ gap: spacing.md }}>
          <ThumbRow ids={session.exercises.map((e) => e.exerciseId)} onPress={(id) => router.push({ pathname: '/sheet/exercise', params: { id, day: session.id } })} />
          <T variant="small" muted>
            {t('today.plannedHint')}
          </T>
        </View>
      </WorkoutBand>
    );

  return (
    <View style={{ gap: spacing.sm }}>
      <WorkoutBand
        label={date < today ? t('today.noWorkout') : t('today.restDay')}
        title={t('today.loosen')}
        meta={[{ icon: 'clock', text: t('today.minutes', { n: 5 }) }]}
        note={t('today.loosenText')}
        figure={['mob_lunge_rot']}
      >
        {date === today ? (
          <Button icon="play" title={t('today.loosenStart')} onPress={() => router.push('/office-break')} />
        ) : (
          <Button title={t('today.backToToday')} onPress={toToday} />
        )}
      </WorkoutBand>
      {date === today && <Row icon="training" title={next.title[lang]} hint={t('today.extraWorkout')} onPress={() => start(next)} />}
    </View>
  );
}

const metaOf = (day: PlanDay, t: (k: string, p?: Record<string, string | number>) => string) => [
  { icon: 'clock' as Glyph, text: t('today.minutes', { n: day.minutes }) },
  { icon: 'list' as Glyph, text: t('today.exercises', { count: day.exercises.length }) },
];

function NextBand({ day, onStart }: { day: PlanDay; onStart: () => void }) {
  const { t, lang, plan, profile, logs } = useApp();
  const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
  const due = isPlannedDay(plan, logs, todayKey(), todayKey());
  // Begründete Steigerung: die erste Übung, die heute schwerer wird als letztes Mal
  const step = day.exercises.map((e) => ({ e, s: suggestNext(e, lastSetsFor(logs, e.exerciseId)) })).find(({ s }) => s.reason !== 'first' && s.reason !== 'hold');
  const hints = [
    step ? t(`today.step.${step.s.reason}`, { name: exerciseById(step.e.exerciseId)?.name[lang] ?? '' }) : null,
    logs.length > 0 && logsThisWeek(logs).length === 0 ? t('today.newWeek') : null,
    day.note?.[lang],
    plan && profile && isDeloadWeek(plan, profile) ? t('today.deload') : null,
  ].filter((h) => !!h);
  return (
    <WorkoutBand
      label={t(due ? 'today.todayWorkout' : 'today.nextWorkout')}
      title={day.title[lang]}
      meta={metaOf(day, t)}
      figure={day.exercises.map((e) => e.exerciseId)}
      height={196}
      aside={
        <View style={{ width: 130, gap: 6, marginTop: spacing.sm }}>
          <T variant="label" muted>
            {t('today.setsOf', { done: 0, total: sets })}
          </T>
          <ProgressBar progress={0} height={5} />
        </View>
      }
    >
      <View style={{ gap: spacing.md }}>
        <ThumbRow ids={day.exercises.map((e) => e.exerciseId)} onPress={(id) => router.push({ pathname: '/sheet/exercise', params: { id, day: day.id } })} />
        {hints.map((h) => (
          <T key={h} variant="small" muted>
            {h}
          </T>
        ))}
        <Button icon="play" title={t('today.start')} onPress={onStart} />
      </View>
    </WorkoutBand>
  );
}

function DoneBand({ log, isToday }: { log: WorkoutLog; isToday: boolean }) {
  const { t, lang, plan } = useApp();
  const all = log.exercises.flatMap((e) => e.sets);
  const done = all.filter((s) => s.done).length;
  const ids = log.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => e.exerciseId);
  return (
    <WorkoutBand
      label={isToday ? t('today.doneToday') : t('today.doneLabel')}
      title={plan?.days.find((d) => d.id === log.dayId)?.title[lang] ?? t('tabs.training')}
      meta={[{ icon: 'clock', text: t('today.minutes', { n: log.durationMin }) }]}
      figure={ids}
      aside={
        <View style={{ width: 130, gap: 6, marginTop: spacing.sm }}>
          <T variant="label" muted>
            {t('today.setsOf', { done, total: all.length })}
          </T>
          <ProgressBar progress={done / Math.max(1, all.length)} height={5} />
        </View>
      }
    >
      <View style={{ gap: spacing.md }}>
        <ThumbRow ids={ids} />
        <Button icon="list" title={t('today.viewLog')} onPress={() => router.push({ pathname: '/sheet/log', params: { id: log.id } })} />
      </View>
    </WorkoutBand>
  );
}

function Quick({ icon, title, hint, progress, onPress }: { icon: Glyph; title: string; hint: string; progress?: number; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, gap: 2, paddingRight: spacing.sm, opacity: pressed ? 0.6 : 1 })}>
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
