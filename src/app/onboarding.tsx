import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type Glyph } from '@/components/Icon';
import { ExerciseThumb, FigurePicker, Segmented, Slant } from '@/components/kit';
import { StepSlider } from '@/components/StepSlider';
import { Button, Chip, Option, Row, T } from '@/components/ui';
import { Wheel } from '@/components/Wheel';
import { ThumbRow, WorkoutBand } from '@/components/WorkoutBand';
import { HealthStep, healthComplete, healthDraftFrom, healthFromDraft, type HealthDraft } from '@/components/HealthStep';
import { Logo } from '@/components/Logo';
import { NoticeCard } from '@/components/NoticeCard';
import type { Equipment } from '@/lib/exercises';
import { FIGURES } from '@/lib/figures';
import { haptic } from '@/lib/haptic';
import { planBlock } from '@/lib/health';
import { answeredStep, FIGURE, HEALTH, LAST, type Answers } from '@/lib/onboardingDraft';
import { nextPlan, suggestedWeekdays } from '@/lib/planGenerator';
import type {
  AgeGroup,
  ClubSessions,
  Experience,
  Goal,
  Level,
  Lifestyle,
  Location,
  Profile,
  SessionMinutes,
  Sex,
  SportCategory,
  SportDetail,
} from '@/lib/types';
import { useApp } from '@/state/AppState';
import { onboardingStore } from '@/state/storage';
import { spacing } from '@/theme/colors';

const GOALS: [Goal, Glyph][] = [
  ['fitness', 'pulse'],
  ['muscle', 'muscle'],
  ['fatloss', 'flame'],
  ['strength', 'barbell'],
  ['athletic', 'bolt'],
];
const LIFESTYLES: [Lifestyle, Glyph][] = [
  ['sitting', 'sit'],
  ['standing', 'stand'],
  ['heavy', 'heavy'],
  ['shift', 'moon'],
];
const SPORT_CATEGORIES: [SportCategory, Glyph][] = [
  ['team', 'team'],
  ['combat', 'combat'],
  ['individual', 'run'],
  ['none', 'none'],
];
const SPORT_DETAILS: Record<Exclude<SportCategory, 'none'>, SportDetail[]> = {
  team: ['soccer', 'football', 'basketball', 'handball', 'other_team'],
  combat: ['boxing', 'mma', 'bjj', 'wrestling', 'other_combat'],
  individual: ['golf', 'tennis', 'running', 'swimming', 'other_individual'],
};
const CLUB: ClubSessions[] = [0, 2, 3];
const EXPERIENCE: Experience[] = ['new', 'mid', 'long'];
const EXPERIENCE_LEVEL: Record<Experience, Level> = { new: 'beginner', mid: 'intermediate', long: 'advanced' };
const DAYS = [1, 2, 3, 4, 5, 6];
const MINUTES: SessionMinutes[] = [15, 30, 45, 60];
const LOCATIONS: [Location, Glyph][] = [
  ['gym', 'gym'],
  ['home', 'home'],
  ['outdoor', 'outdoor'],
];
const EQUIPMENT: [Equipment, Glyph][] = [
  ['bodyweight', 'stand'],
  ['dumbbells', 'training'],
  ['kettlebell', 'kettlebell'],
  ['bands', 'band'],
  ['pullupbar', 'pullup'],
  ['barbell', 'barbell'],
  ['medball', 'team'],
  ['machines', 'gym'],
];
/** Im Gym gehen wir von einer normalen Ausstattung aus und fragen nicht einzeln. */
const GYM_EQUIPMENT: Equipment[] = ['dumbbells', 'barbell', 'machines', 'pullupbar', 'medball', 'kettlebell', 'bands'];
const AGE_GROUPS: AgeGroup[] = ['16-19', '20-29', '30-39', '40-49', '50-59', '60+'];
const SEXES: Sex[] = ['male', 'female', 'unspecified'];

function toProfile(d: Answers): Profile | null {
  if (!d.goal || !d.lifestyle || !d.sportCategory || !d.experience || !d.daysPerWeek || !d.sessionMinutes) return null;
  if (!d.location || !d.equipment || !d.ageGroup || !d.sex || !d.consent) return null;
  return {
    goal: d.goal,
    lifestyle: d.lifestyle,
    sportCategory: d.sportCategory,
    ...(d.sportCategory !== 'none' && d.sportDetail ? { sportDetail: d.sportDetail } : {}),
    ...(d.sportCategory !== 'none' && d.clubSessions !== undefined ? { clubSessions: d.clubSessions } : {}),
    experience: d.experience,
    level: EXPERIENCE_LEVEL[d.experience],
    daysPerWeek: d.daysPerWeek,
    sessionMinutes: d.sessionMinutes,
    location: d.location,
    equipment: d.equipment.filter((e) => e !== 'bodyweight'),
    ageGroup: d.ageGroup,
    sex: d.sex,
    consentAt: new Date().toISOString(),
  };
}

export default function Onboarding() {
  const { t, colors, lang, completeOnboarding, profile: current, plan, settings, setSettings } = useApp();
  // Stand beim Öffnen: Ein Abgleich im Hintergrund darf laufende Antworten nicht durcheinanderbringen
  const [existing] = useState(current);
  // Unterbrochene Einrichtung: dort weitermachen, wo man aufgehört hat
  const [saved] = useState(() => (current ? null : onboardingStore.get()));
  const params = useLocalSearchParams<{ step?: string }>();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const first = existing ? (params.step === 'health' ? HEALTH : 1) : 0;
  const [step, setStep] = useState(saved?.step ?? first);
  const [forward, setForward] = useState(true);
  // Beim Bearbeiten stehen die bisherigen Antworten drin; neue Nutzer starten leer.
  const [d, setD] = useState<Answers>(() =>
    existing
      ? {
          ...existing,
          equipment: existing.location === 'gym' || existing.equipment.length ? existing.equipment : ['bodyweight'],
          consent: true,
        }
      : (saved?.answers ?? {}),
  );
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const [hd, setHd] = useState<HealthDraft>(() => healthDraftFrom(existing?.health));
  const profile = useMemo(() => {
    const p = toProfile(d);
    if (!p) return null;
    const health = healthFromDraft(hd, existing?.health?.consentAt);
    return health ? { ...p, health } : p;
  }, [d, hd, existing]);
  const preview = useMemo(() => (step === LAST && profile ? nextPlan({ profile: current, plan }, profile) : null), [step, profile, current, plan]);

  // Auf der Startseite angemeldet und das Profil kam aus der Online-Sicherung: Fragebogen überspringen
  const done = useRef(false);
  useEffect(() => {
    if (!existing && current && step === 0 && !done.current) {
      done.current = true;
      void onboardingStore.set(null);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    }
  }, [existing, current, step]);

  // Zwischenstand nur auf dem Handy und ohne Gesundheitsangaben
  useEffect(() => {
    if (!existing && !done.current && step > 0) void onboardingStore.set({ step, answers: d });
  }, [existing, step, d]);

  const answered = step === HEALTH ? healthComplete(hd) : step === LAST ? !!profile : answeredStep(step, d);
  const go = (to: number) => {
    setForward(to > step);
    setStep(to);
  };
  const next = () => {
    if (step < LAST) return go(step + 1);
    if (!profile) return;
    done.current = true;
    haptic.done();
    completeOnboarding(profile);
    void onboardingStore.set(null);
    router.replace('/');
  };
  const back = () => {
    if (step > first) go(step - 1);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const chooseLocation = (loc: Location) =>
    setD((prev) => ({
      ...prev,
      location: loc,
      equipment: loc === 'gym' ? GYM_EQUIPMENT : prev.location === loc ? prev.equipment : [],
    }));

  const toggleEquipment = (e: Equipment) =>
    setD((prev) => {
      const cur = prev.equipment ?? [];
      if (e === 'bodyweight') return { ...prev, equipment: cur.includes('bodyweight') ? [] : ['bodyweight'] };
      const without = cur.filter((x) => x !== 'bodyweight' && x !== e);
      return { ...prev, equipment: cur.includes(e) ? without : [...without, e] };
    });

  if (step === 0) return <Welcome onStart={next} />;

  let content: React.ReactNode = null;
  let title = '';
  switch (step) {
    case 1:
      title = t('onboarding.goalTitle');
      content = (
        <View style={{ gap: spacing.sm }}>
          {GOALS.map(([g, icon]) => (
            <Option key={g} icon={icon} label={t(`goals.${g}`)} selected={d.goal === g} onPress={() => set('goal', g)} />
          ))}
        </View>
      );
      break;
    case 2:
      title = t('onboarding.lifestyleTitle');
      content = (
        <>
          <Group title={t('onboarding.lifestyleLabel')} hint={d.lifestyle ? t(`lifestyles.${d.lifestyle}Hint`) : undefined}>
            <Tiles items={LIFESTYLES.map(([key, icon]) => ({ key, icon, label: t(`onboarding.life.${key}`) }))} value={d.lifestyle} onChange={(l) => set('lifestyle', l)} />
          </Group>
          <Group title={t('onboarding.sportTitle')} hint={d.sportCategory && d.sportCategory !== 'none' ? t('onboarding.sportHint') : undefined}>
            <Tiles
              items={SPORT_CATEGORIES.map(([key, icon]) => ({ key, icon, label: t(`onboarding.sport.${key}`) }))}
              value={d.sportCategory}
              onChange={(c) =>
                setD((prev) => ({
                  ...prev,
                  sportCategory: c,
                  ...(prev.sportCategory !== c ? { sportDetail: undefined, clubSessions: undefined } : {}),
                }))
              }
            />
          </Group>
          {d.sportCategory && d.sportCategory !== 'none' && (
            <>
              <Group title={t('onboarding.sportDetailTitle')}>
                <View style={styles.wrap}>
                  {SPORT_DETAILS[d.sportCategory].map((s) => (
                    <Chip key={s} label={t(`sportDetails.${s}`)} selected={d.sportDetail === s} onPress={() => set('sportDetail', d.sportDetail === s ? undefined : s)} />
                  ))}
                </View>
              </Group>
              <Group title={t('onboarding.clubTitle')}>
                <View style={styles.wrap}>
                  {CLUB.map((c) => (
                    <Chip key={c} label={t(`clubSessions.${c}`)} selected={d.clubSessions === c} onPress={() => set('clubSessions', d.clubSessions === c ? undefined : c)} />
                  ))}
                </View>
              </Group>
            </>
          )}
        </>
      );
      break;
    case 3:
      title = t('onboarding.rhythmTitle');
      content = (
        <>
          <Group title={t('onboarding.experienceTitle')} hint={d.experience ? t(`experience.${d.experience}`) : undefined}>
            <Segmented items={EXPERIENCE.map((key) => ({ key, label: t(`onboarding.exp.${key}`) }))} value={d.experience} onChange={(e) => set('experience', e)} />
          </Group>
          <Group title={t('onboarding.daysLabel')} value={d.daysPerWeek}>
            <StepSlider label={t('onboarding.daysLabel')} values={DAYS} value={d.daysPerWeek} onChange={(n) => set('daysPerWeek', n)} />
          </Group>
          <Group title={t('onboarding.minutesLabel')} value={d.sessionMinutes}>
            <StepSlider label={t('onboarding.minutesLabel')} values={MINUTES} value={d.sessionMinutes} onChange={(n) => set('sessionMinutes', n as SessionMinutes)} />
          </Group>
          {d.daysPerWeek && d.lifestyle !== 'shift' ? <WeekPreview days={suggestedWeekdays(d.daysPerWeek)} /> : null}
          {d.daysPerWeek ? (
            <T variant="small" muted>
              {t(d.lifestyle === 'shift' ? 'onboarding.shiftHint' : 'onboarding.weekHint')}
            </T>
          ) : null}
        </>
      );
      break;
    case 4:
      title = t('onboarding.locationTitle');
      content = (
        <>
          <Tiles items={LOCATIONS.map(([key, icon]) => ({ key, icon, label: t(`onboarding.place.${key}`) }))} value={d.location} onChange={chooseLocation} />
          {d.location === 'gym' && <T muted>{t('onboarding.gymHint')}</T>}
          {d.location && d.location !== 'gym' && (
            <Group title={t('onboarding.equipmentTitle')}>
              <View style={styles.wrap}>
                {EQUIPMENT.map(([e, icon]) => (
                  <Chip key={e} icon={icon} label={t(`equipment.${e}`)} selected={!!d.equipment?.includes(e)} onPress={() => toggleEquipment(e)} />
                ))}
              </View>
            </Group>
          )}
        </>
      );
      break;
    case FIGURE:
      title = t('figure.question');
      content = (
        <>
          <T muted style={{ marginTop: -spacing.md }}>
            {t('figure.same')}
          </T>
          <FigurePicker value={settings.figure} onChange={(figure) => setSettings({ figure })} height={Math.min(380, height * 0.45)} />
          <T variant="small" muted>
            {t('figure.change')}
          </T>
        </>
      );
      break;
    case 6:
      title = t('onboarding.aboutTitle');
      content = (
        <>
          <Group title={t('onboarding.ageGroup')}>
            <Wheel label={t('onboarding.ageGroup')} empty={t('onboarding.choose')} items={AGE_GROUPS.map((key) => ({ key, label: t(`ageGroups.${key}`) }))} value={d.ageGroup} onChange={(a) => set('ageGroup', a)} />
          </Group>
          <Group title={t('onboarding.sex')} hint={t('onboarding.aboutHint')}>
            <Segmented items={SEXES.map((key) => ({ key, label: t(`sex.${key}`) }))} value={d.sex} onChange={(s) => set('sex', s)} />
          </Group>
        </>
      );
      break;
    case 7:
      title = t('onboarding.consentTitle');
      content = (
        <>
          <View>
            <Row icon="phone" title={t('onboarding.dataPhone')} hint={t('onboarding.dataPhoneHint')} />
            <Row icon="none" title={t('onboarding.dataNoAds')} />
            <Row icon="trash" title={t('onboarding.dataDelete')} hint={t('onboarding.dataDeleteHint')} />
          </View>
          <View style={{ backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs }}>
            <Row title={t('onboarding.consentCheck')} checked={!!d.consent} onPress={() => set('consent', !d.consent)} />
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/sheet/privacy')} hitSlop={8}>
            <T variant="h3" accent>
              {t('onboarding.readAll')}
            </T>
          </Pressable>
          <T variant="small" muted>
            {t('onboarding.disclaimer')}
          </T>
        </>
      );
      break;
    case HEALTH:
      title = t('health.title');
      content = (
        <>
          {!hd.skip && (
            <T variant="small" muted>
              {t('health.hint')}
            </T>
          )}
          <HealthStep d={hd} onChange={setHd} />
        </>
      );
      break;
    default: {
      const noPlan = planBlock(profile?.health) ?? 'missing';
      title = t(preview ? 'onboarding.previewTitle' : `noPlan.${noPlan}.title`);
      content = (
        <>
          <T muted style={{ marginTop: -spacing.md }}>
            {preview ? t('onboarding.previewText', { days: preview.days.length, min: profile?.sessionMinutes ?? 0 }) : t(`noPlan.${noPlan}.text`)}
          </T>
          {preview?.hints.map((h) => (
            <T key={h.de} variant="small" muted>
              {h[lang]}
            </T>
          ))}
          {preview && preview.suggestedWeekdays.length > 0 && <WeekPreview days={preview.suggestedWeekdays} />}
          {preview && (
            <WorkoutBand
              label={t('onboarding.firstWorkout')}
              title={preview.days[0].title[lang]}
              meta={[
                { icon: 'clock', text: t('today.minutes', { n: preview.days[0].minutes }) },
                { icon: 'list', text: t('today.exercises', { count: preview.days[0].exercises.length }) },
              ]}
              figure={preview.days[0].exercises.map((e) => e.exerciseId)}
              height={180}
            >
              <ThumbRow ids={preview.days[0].exercises.map((e) => e.exerciseId)} />
            </WorkoutBand>
          )}
          <View>
            {preview?.days.slice(1).map((day) => (
              <Row
                key={day.id}
                lead={<ExerciseThumb id={day.exercises[0]?.exerciseId ?? ''} />}
                title={day.title[lang]}
                hint={t('today.exercises', { count: day.exercises.length })}
                value={t('today.minutes', { n: day.minutes })}
              />
            ))}
          </View>
        </>
      );
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.head, { paddingTop: insets.top, minHeight: insets.top + 48 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={back} hitSlop={10} style={styles.back}>
          <Icon name="back" />
        </Pressable>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={t('onboarding.stepOf', { n: Math.min(step, HEALTH), total: HEALTH })}
          accessibilityValue={{ min: 0, max: LAST, now: step }}
          style={{ flex: 1, height: 5, backgroundColor: colors.raised }}
        >
          <View style={{ width: `${(step / LAST) * 100}%`, height: 5, backgroundColor: colors.accent }} />
        </View>
        {(step === HEALTH && !hd.skip) || (step === FIGURE && !settings.figure) ? (
          <Pressable accessibilityRole="button" onPress={() => (step === FIGURE ? next() : setHd((h) => ({ ...h, skip: true })))} hitSlop={10}>
            <T variant="small" muted>
              {t('common.skip')}
            </T>
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>
      <ScrollView key={`${step}${step === HEALTH && !!hd.skip}`} contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xxl }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={reduced ? undefined : (forward ? FadeInRight : FadeInLeft).duration(240)} style={{ gap: spacing.xxl }}>
          <T variant="display">{title}</T>
          {content}
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.lg }}>
        <Button
          icon={step === LAST && preview ? 'play' : undefined}
          title={step === LAST ? t(preview ? 'onboarding.finish' : 'onboarding.finishNoPlan') : step === HEALTH && hd.skip ? t('onboarding.withoutHealth') : t('common.next')}
          onPress={next}
          disabled={!answered}
        />
      </View>
    </View>
  );
}

/** Begrüßung: Figur, ein Satz, los. Die Sprache folgt dem Handy und lässt sich hier umstellen. */
function Welcome({ onStart }: { onStart: () => void }) {
  const { t, colors, lang, setSettings, cloudAvailable, account, figure } = useApp();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { source, ratio } = FIGURES[figure].welcome;
  const h = Math.min(height * 1.02, width * 2.1);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
      <Image source={source} accessible={false} style={{ position: 'absolute', height: h, width: h * ratio, left: (width - h * ratio) / 2, top: insets.top + 6 }} />
      <View style={[styles.head, { paddingTop: insets.top, minHeight: insets.top + 48, justifyContent: 'space-between' }]}>
        <Logo width={34} />
        <View style={{ width: 112 }} accessibilityLabel={t('onboarding.language')}>
          <Segmented
            items={[
              { key: 'de', label: 'DE' },
              { key: 'en', label: 'EN' },
            ]}
            value={lang}
            onChange={(language) => setSettings({ language })}
          />
        </View>
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ backgroundColor: colors.bg, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: insets.bottom + spacing.lg, gap: spacing.sm }}>
        <NoticeCard />
        <T variant="hero">{t('onboarding.welcomeTitle')}</T>
        <T muted>{t('onboarding.welcomeText')}</T>
        <Button title={t('onboarding.start')} onPress={onStart} style={{ marginTop: spacing.md }} />
        {cloudAvailable && !account && <Button title={t('onboarding.haveAccount')} variant="secondary" onPress={() => router.push('/account')} />}
      </View>
    </View>
  );
}

function Group({ title, hint, value, children }: { title: string; hint?: string; value?: number; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, minHeight: value === undefined ? undefined : 32 }}>
        <T variant="h3" style={{ flex: 1 }}>
          {title}
        </T>
        {value !== undefined && (
          <T variant="number" style={{ fontSize: 25 }}>
            {value}
          </T>
        )}
      </View>
      {children}
      {hint ? (
        <T variant="small" muted>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Kurze Auswahl nebeneinander: Zeichen und ein Wort */
function Tiles<K extends string>({ items, value, onChange }: { items: { key: K; icon: Glyph; label: string }[]; value: K | undefined; onChange: (k: K) => void }) {
  const { colors } = useApp();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 7 }}>
      {items.map((i) => {
        const on = i.key === value;
        return (
          <Pressable
            key={i.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              haptic.tick();
              onChange(i.key);
            }}
            style={({ pressed }) => [styles.tile, { backgroundColor: on ? colors.text : colors.surface, opacity: pressed ? 0.85 : 1 }]}
          >
            <Icon name={i.icon} size={27} color={on ? colors.bg : colors.accentText} />
            <T variant="label" numberOfLines={1} style={{ color: on ? colors.bg : colors.text, fontSize: 12.5 }}>
              {i.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Vorgeschlagene Trainingstage */
function WeekPreview({ days }: { days: number[] }) {
  const { lang, colors } = useApp();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {Array.from({ length: 7 }, (_, i) => {
        const on = days.includes(i);
        // 1. Januar 2024 war ein Montag
        const name = new Date(2024, 0, 1 + i, 12).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'short' }).slice(0, 2);
        return (
          <View key={i} style={{ width: 42, height: 34, alignItems: 'center', justifyContent: 'center' }}>
            {on && <Slant width={42} height={34} color={colors.text} />}
            <T variant="h3" style={{ color: on ? colors.bg : colors.textMuted, fontSize: 15 }}>
              {name}
            </T>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl },
  back: { width: 28, height: 44, justifyContent: 'center', marginLeft: -6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { flex: 1, height: 88, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
