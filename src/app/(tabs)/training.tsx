import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { BodyExplorer } from '@/components/BodyExplorer';
import { BodyMap } from '@/components/BodyMap';
import { ExerciseThumb, Segmented } from '@/components/kit';
import { Library } from '@/components/Library';
import { NoPlanCard } from '@/components/NoPlanCard';
import { OpenWorkoutCard } from '@/components/OpenWorkoutCard';
import { useTabBarHeight } from '@/components/TabBar';
import { Button, Fold, Row, Screen, Section, T } from '@/components/ui';
import { WorkoutBand } from '@/components/WorkoutBand';
import { catalogById } from '@/lib/catalog';
import { exerciseById } from '@/lib/exercises';
import { haptic } from '@/lib/haptic';
import { muscleById } from '@/lib/muscles';
import { estimateMinutes } from '@/lib/planGenerator';
import { upcoming } from '@/lib/schedule';
import { lastSetsFor } from '@/lib/stats';
import type { PlanDay, PlannedExercise } from '@/lib/types';
import { doneSets } from '@/lib/workoutDraft';
import { todayKey, useApp } from '@/state/AppState';
import { useWorkoutDraft } from '@/state/storage';
import { spacing } from '@/theme/colors';

type View_ = 'plan' | 'library' | 'body';

export default function Training() {
  const { t, lang, plan, profile, logs } = useApp();
  const draft = useWorkoutDraft();
  const bottom = useTabBarHeight();
  const [view, setView] = useState<View_>('plan');
  const [index, setIndex] = useState(0);
  if (!profile) return null;

  const days = plan ? upcoming(plan, logs, todayKey()) : [];
  // Nach einer Planänderung kann es weniger Einheiten geben
  const day = days[Math.min(index, days.length - 1)]?.day;
  const unfinished = !!draft && doneSets(draft) > 0 && !logs.some((l) => l.id === draft.id);

  return (
    <Screen
      key={view}
      area={t('tabs.training')}
      bar={
        <Segmented
          items={[
            { key: 'plan', label: t('training.plan') },
            { key: 'library', label: t('training.exercises') },
            { key: 'body', label: t('training.body') },
          ]}
          value={view}
          onChange={setView}
        />
      }
      footer={
        view === 'plan' && day && !unfinished ? (
          <Footer bottom={bottom}>
            <Button icon="play" title={t('training.startDay', { name: day.title[lang] })} onPress={() => router.push({ pathname: '/workout/[day]', params: { day: day.id } })} />
          </Footer>
        ) : undefined
      }
    >
      {view === 'library' && <Library />}
      {view === 'body' && <BodyExplorer />}
      {view === 'plan' && (
        <>
          <OpenWorkoutCard />
          {!plan && <NoPlanCard />}
          {day && <DayPager days={days} onIndex={setIndex} />}
          {day && <DayExercises day={day} />}
          <More day={day} />
        </>
      )}
    </Screen>
  );
}

function Footer({ bottom, children }: { bottom: number; children: React.ReactNode }) {
  const { colors } = useApp();
  return <View style={{ position: 'absolute', left: 0, right: 0, bottom, paddingHorizontal: spacing.xl, paddingVertical: 10, backgroundColor: colors.bg }}>{children}</View>;
}

const mainMuscles = (day: PlanDay, lang: 'de' | 'en') =>
  [...new Set(day.exercises.flatMap((e) => catalogById(e.exerciseId)?.primaryMuscles.slice(0, 1) ?? []))]
    .slice(0, 3)
    .map((m) => muscleById(m)?.name[lang])
    .filter(Boolean)
    .join(', ');

/** Einheiten nebeneinander zum Wischen. Die nächste steht vorn. */
function DayPager({ days, onIndex }: { days: { day: PlanDay; date?: string }[]; onIndex: (i: number) => void }) {
  const { t, lang } = useApp();
  const { width } = useWindowDimensions();
  const card = days.length > 1 ? width - 64 : width;
  const step = card + 8;
  const [at, setAt] = useState(0);
  const name = (d: { date?: string }, i: number) =>
    !d.date
      ? i === 0
        ? t('today.nextUp')
        : t('training.unit', { n: i + 1, total: days.length })
      : d.date === todayKey()
        ? t('tabs.today')
        : new Date(`${d.date}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long' });
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={step}
      decelerationRate="fast"
      disableIntervalMomentum
      scrollEventThrottle={32}
      onScroll={(e) => {
        const end = e.nativeEvent.contentOffset.x + e.nativeEvent.layoutMeasurement.width >= e.nativeEvent.contentSize.width - 4;
        const i = end ? days.length - 1 : Math.max(0, Math.min(days.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
        if (i === at) return;
        haptic.tick();
        setAt(i);
        onIndex(i);
      }}
      style={{ marginHorizontal: -spacing.xl }}
      contentContainerStyle={{ gap: 8 }}
    >
      {days.map((d, i) => (
        <WorkoutBand
          key={d.day.id}
          style={{ width: card, marginHorizontal: 0 }}
          label={name(d, i)}
          title={d.day.title[lang]}
          meta={[{ icon: 'clock', text: t('today.minutes', { n: estimateMinutes(d.day) }) }]}
          note={mainMuscles(d.day, lang)}
          figure={d.day.exercises.map((e) => e.exerciseId)}
          height={170}
        />
      ))}
    </ScrollView>
  );
}

function DayExercises({ day }: { day: PlanDay }) {
  const { t, lang } = useApp();
  const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
  return (
    <Section
      title={t('today.exercises', { count: day.exercises.length })}
      action={
        <T variant="small" muted>
          {t('today.sets', { n: sets })}
        </T>
      }
    >
      {day.note && (
        <T variant="small" muted>
          {day.note[lang]}
        </T>
      )}
      <View>
        {day.exercises.map((e) => (
          <PlanRow key={e.exerciseId} e={e} day={day} />
        ))}
      </View>
    </Section>
  );
}

/** Übung im Plan: antippen öffnet Einzelheiten, nach links wischen tauscht. */
function PlanRow({ e, day }: { e: PlannedExercise; day: PlanDay }) {
  const { t, lang, colors, logs } = useApp();
  const ex = exerciseById(e.exerciseId);
  const weight = Math.max(0, ...(lastSetsFor(logs, e.exerciseId) ?? []).filter((s) => s.done).map((s) => s.weight));
  // Loslassen nach dem Wischen darf nicht als Antippen zählen
  const swiped = useRef(0);
  // Beim Verlassen der Seite wieder zuklappen
  const swipe = useRef<SwipeableMethods>(null);
  useFocusEffect(useCallback(() => () => swipe.current?.close(), []));
  const open = (swap: boolean) => router.push({ pathname: '/sheet/exercise', params: { id: e.exerciseId, day: day.id, ...(swap ? { swap: '1' } : {}) } });
  return (
    <Swipeable
      ref={swipe}
      friction={1.6}
      rightThreshold={36}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => (swiped.current = Date.now())}
      onSwipeableWillOpen={() => (swiped.current = Date.now())}
      onSwipeableWillClose={() => (swiped.current = Date.now())}
      containerStyle={{ marginHorizontal: -spacing.xl }}
      renderRightActions={(_, __, methods) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            methods.close();
            open(true);
          }}
          style={[styles.swap, { backgroundColor: colors.accent }]}
        >
          <T variant="h3" style={{ color: colors.bg, fontSize: 14 }}>
            {t('training.swap')}
          </T>
        </Pressable>
      )}
    >
      <View style={{ backgroundColor: colors.bg, paddingHorizontal: spacing.xl }}>
        <Row
          lead={<ExerciseThumb id={e.exerciseId} />}
          title={ex?.name[lang] ?? ''}
          hint={`${e.sets} × ${e.reps}${ex?.timed ? ' s' : ''}${weight > 0 ? ` · ${weight.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')} kg` : ''}`}
          onPress={() => Date.now() - swiped.current > 250 && open(false)}
        />
      </View>
    </Swipeable>
  );
}

/** Alles rund um den Plan, das man nicht jedes Mal braucht */
function More({ day }: { day?: PlanDay }) {
  const { t, lang, plan, profile, regeneratePlan, levelTests } = useApp();
  // Hauptmuskel voll, Hilfsmuskel schwächer
  const muscles: Record<string, number> = {};
  for (const e of day?.exercises ?? []) {
    const ex = catalogById(e.exerciseId);
    for (const m of ex?.secondaryMuscles ?? []) muscles[m] = Math.max(muscles[m] ?? 0, 0.4);
    for (const m of ex?.primaryMuscles ?? []) muscles[m] = 1;
  }
  return (
    <View>
      {day && (
        <Fold title={t('bodymap.musclesTitle')}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xl }}>
            {(['front', 'back'] as const).map((v) => (
              <BodyMap key={v} view={v} height={260} highlight={muscles} onSelect={(m) => router.push({ pathname: '/exercises', params: { muscle: m } })} />
            ))}
          </View>
        </Fold>
      )}
      {plan && (
        <Fold title={t('training.adjust')}>
          {/* Hinweise zum Plan, z. B. aus dem Gesundheits-Check */}
          {plan.hints.map((h) => (
            <T key={h.de} variant="small" muted>
              {h[lang]}
            </T>
          ))}
          <Row icon="person" title={t('training.answers')} hint={t('training.answersHint')} onPress={() => router.push('/onboarding')} />
          <Row
            icon="swap"
            title={t('training.regenerate')}
            onPress={() => {
              regeneratePlan();
              haptic.done();
            }}
          />
        </Fold>
      )}
      <Row
        icon="progress"
        title={t('levelTest.cardTitle')}
        hint={levelTests[0] ? t('levelTest.cardDone', { level: t(`levels.${levelTests[0].level}`) }) : t('levelTest.cardText')}
        onPress={() => router.push('/level-test')}
      />
      {profile?.lifestyle === 'sitting' && <Row icon="sit" title={t('today.officeBreak')} hint={t('today.officeBreakText')} onPress={() => router.push('/office-break')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  swap: { width: 104, marginVertical: 8, alignItems: 'center', justifyContent: 'center' },
});
