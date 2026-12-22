import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chip, Option, T, type IconName } from '@/components/ui';
import { HealthStep, healthComplete, healthDraftFrom, healthFromDraft, type HealthDraft } from '@/components/HealthStep';
import { Logo } from '@/components/Logo';
import { NoticeCard } from '@/components/NoticeCard';
import { exerciseById, type Equipment } from '@/lib/exercises';
import { planBlock } from '@/lib/health';
import { nextPlan } from '@/lib/planGenerator';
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
import { radius, spacing } from '@/theme/colors';

const GOALS: { key: Goal; icon: IconName }[] = [
  { key: 'muscle', icon: 'body-outline' },
  { key: 'fatloss', icon: 'flame-outline' },
  { key: 'strength', icon: 'barbell-outline' },
  { key: 'fitness', icon: 'heart-outline' },
  { key: 'athletic', icon: 'flash-outline' },
];
const LIFESTYLES: { key: Lifestyle; icon: IconName }[] = [
  { key: 'sitting', icon: 'laptop-outline' },
  { key: 'standing', icon: 'walk-outline' },
  { key: 'heavy', icon: 'construct-outline' },
  { key: 'shift', icon: 'moon-outline' },
];
const SPORT_CATEGORIES: { key: SportCategory; icon: IconName }[] = [
  { key: 'team', icon: 'people-outline' },
  { key: 'combat', icon: 'hand-left-outline' },
  { key: 'individual', icon: 'person-outline' },
  { key: 'none', icon: 'remove-circle-outline' },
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
const LOCATIONS: { key: Location; icon: IconName }[] = [
  { key: 'gym', icon: 'business-outline' },
  { key: 'home', icon: 'home-outline' },
  { key: 'outdoor', icon: 'sunny-outline' },
];
const EQUIPMENT: Equipment[] = ['bodyweight', 'dumbbells', 'kettlebell', 'bands', 'pullupbar', 'barbell', 'medball', 'machines'];
/** Im Gym gehen wir von einer normalen Ausstattung aus und fragen nicht einzeln. */
const GYM_EQUIPMENT: Equipment[] = ['dumbbells', 'barbell', 'machines', 'pullupbar', 'medball', 'kettlebell', 'bands'];
const AGE_GROUPS: AgeGroup[] = ['16-19', '20-29', '30-39', '40-49', '50-59', '60+'];
const SEXES: Sex[] = ['male', 'female', 'unspecified'];

/** Antworten während des Onboardings: nichts vorausgewählt */
type Draft = Partial<Omit<Profile, 'level' | 'consentAt'>> & { consent?: boolean };

const QUESTIONS = 9;
/** Schritt 0 = Begrüßung, 1–8 = Fragen, 9 = Gesundheits-Check, 10 = Plan-Vorschau */
const LAST = QUESTIONS + 1;

function toProfile(d: Draft): Profile | null {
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
  const { t, colors, lang, setSettings, completeOnboarding, profile: current, plan, cloudAvailable, account } = useApp();
  // Stand beim Öffnen: Ein Abgleich im Hintergrund darf laufende Antworten nicht durcheinanderbringen
  const [existing] = useState(current);
  const params = useLocalSearchParams<{ step?: string }>();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(existing ? (params.step === 'health' ? QUESTIONS : 1) : 0);
  // Beim Bearbeiten stehen die bisherigen Antworten drin; neue Nutzer starten leer.
  const [d, setD] = useState<Draft>(() =>
    existing
      ? {
          ...existing,
          equipment: existing.location === 'gym' || existing.equipment.length ? existing.equipment : ['bodyweight'],
          consent: true,
        }
      : {},
  );
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((prev) => ({ ...prev, [k]: v }));
  const [hd, setHd] = useState<HealthDraft>(() => healthDraftFrom(existing?.health));
  const profile = useMemo(() => {
    const p = toProfile(d);
    if (!p) return null;
    const health = healthFromDraft(hd, existing?.health?.consentAt);
    return health ? { ...p, health } : p;
  }, [d, hd, existing]);
  const preview = useMemo(() => (step === LAST && profile ? nextPlan({ profile: current, plan }, profile) : null), [step, profile, current, plan]);
  const noPlan = planBlock(profile?.health) ?? 'missing';

  // Auf der Startseite angemeldet und das Profil kam aus der Online-Sicherung: Fragebogen überspringen
  const done = useRef(false);
  useEffect(() => {
    if (!existing && current && step === 0 && !done.current) {
      done.current = true;
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    }
  }, [existing, current, step]);

  const answered: Record<number, boolean> = {
    0: true,
    1: !!d.goal,
    2: !!d.lifestyle,
    3: !!d.sportCategory,
    4: !!d.experience,
    5: !!d.daysPerWeek && !!d.sessionMinutes,
    6: !!d.location && (d.location === 'gym' || (d.equipment?.length ?? 0) > 0),
    7: !!d.ageGroup && !!d.sex,
    8: !!d.consent,
    9: healthComplete(hd),
    10: !!profile,
  };

  const next = () => {
    if (step < LAST) setStep(step + 1);
    else if (profile) {
      completeOnboarding(profile);
      router.replace('/');
    }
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

  let content: React.ReactNode = null;
  switch (step) {
    case 0:
      content = (
        <View style={{ gap: spacing.xl, paddingTop: spacing.xl, flex: 1 }}>
          <Logo width={150} />
          <NoticeCard />
          <T variant="display">{t('onboarding.welcomeTitle')}</T>
          <T muted style={{ fontSize: 16, lineHeight: 24 }}>
            {t('onboarding.welcomeText')}
          </T>
          <View style={{ gap: spacing.sm }}>
            <T variant="label" muted>
              {t('onboarding.language')}
            </T>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Chip label="Deutsch" selected={lang === 'de'} onPress={() => setSettings({ language: 'de' })} />
              <Chip label="English" selected={lang === 'en'} onPress={() => setSettings({ language: 'en' })} />
            </View>
          </View>
          {cloudAvailable && !account && (
            <Button title={t('onboarding.haveAccount')} variant="secondary" onPress={() => router.push('/account')} />
          )}
        </View>
      );
      break;
    case 1:
      content = (
        <Step n={1} title={t('onboarding.goalTitle')}>
          {GOALS.map((g) => (
            <Option key={g.key} icon={g.icon} label={t(`goals.${g.key}`)} selected={d.goal === g.key} onPress={() => set('goal', g.key)} />
          ))}
        </Step>
      );
      break;
    case 2:
      content = (
        <Step n={2} title={t('onboarding.lifestyleTitle')} hint={t('onboarding.lifestyleHint')}>
          {LIFESTYLES.map((l) => (
            <Option
              key={l.key}
              icon={l.icon}
              label={t(`lifestyles.${l.key}`)}
              hint={t(`lifestyles.${l.key}Hint`)}
              selected={d.lifestyle === l.key}
              onPress={() => set('lifestyle', l.key)}
            />
          ))}
        </Step>
      );
      break;
    case 3:
      content = (
        <Step n={3} title={t('onboarding.sportTitle')} hint={t('onboarding.sportHint')}>
          {SPORT_CATEGORIES.map((c) => (
            <Option
              key={c.key}
              icon={c.icon}
              label={t(`sportCategories.${c.key}`)}
              selected={d.sportCategory === c.key}
              onPress={() =>
                setD((prev) => ({
                  ...prev,
                  sportCategory: c.key,
                  ...(prev.sportCategory !== c.key ? { sportDetail: undefined, clubSessions: undefined } : {}),
                }))
              }
            />
          ))}
          {d.sportCategory && d.sportCategory !== 'none' && (
            <>
              <T variant="label" muted style={{ marginTop: spacing.md }}>
                {t('onboarding.sportDetailTitle')}
              </T>
              <View style={styles.wrap}>
                {SPORT_DETAILS[d.sportCategory].map((s) => (
                  <Chip
                    key={s}
                    label={t(`sportDetails.${s}`)}
                    selected={d.sportDetail === s}
                    onPress={() => set('sportDetail', d.sportDetail === s ? undefined : s)}
                  />
                ))}
              </View>
              <T variant="label" muted style={{ marginTop: spacing.md }}>
                {t('onboarding.clubTitle')}
              </T>
              <View style={styles.wrap}>
                {CLUB.map((c) => (
                  <Chip
                    key={c}
                    label={t(`clubSessions.${c}`)}
                    selected={d.clubSessions === c}
                    onPress={() => set('clubSessions', d.clubSessions === c ? undefined : c)}
                  />
                ))}
              </View>
            </>
          )}
        </Step>
      );
      break;
    case 4:
      content = (
        <Step n={4} title={t('onboarding.experienceTitle')}>
          {EXPERIENCE.map((e) => (
            <Option key={e} label={t(`experience.${e}`)} selected={d.experience === e} onPress={() => set('experience', e)} />
          ))}
        </Step>
      );
      break;
    case 5:
      content = (
        <Step n={5} title={t('onboarding.frequencyTitle')}>
          <T variant="label" muted>
            {t('onboarding.daysLabel')}
          </T>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {DAYS.map((n) => (
              <NumberBox key={n} value={n} selected={d.daysPerWeek === n} onPress={() => set('daysPerWeek', n)} label={`${n} ${t('onboarding.daysLabel')}`} />
            ))}
          </View>
          <T variant="label" muted style={{ marginTop: spacing.lg }}>
            {t('onboarding.minutesLabel')}
          </T>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {MINUTES.map((m) => (
              <NumberBox
                key={m}
                value={m}
                selected={d.sessionMinutes === m}
                onPress={() => set('sessionMinutes', m)}
                label={`${m} ${t('onboarding.minutesLabel')}`}
              />
            ))}
          </View>
        </Step>
      );
      break;
    case 6:
      content = (
        <Step n={6} title={t('onboarding.locationTitle')}>
          {LOCATIONS.map((l) => (
            <Option key={l.key} icon={l.icon} label={t(`locations.${l.key}`)} selected={d.location === l.key} onPress={() => chooseLocation(l.key)} />
          ))}
          {d.location && d.location !== 'gym' && (
            <>
              <T variant="h3" style={{ marginTop: spacing.md }}>
                {t('onboarding.equipmentTitle')}
              </T>
              <T variant="small" muted>
                {t('onboarding.equipmentHint')}
              </T>
              <View style={styles.wrap}>
                {EQUIPMENT.map((e) => (
                  <Chip key={e} label={t(`equipment.${e}`)} selected={!!d.equipment?.includes(e)} onPress={() => toggleEquipment(e)} />
                ))}
              </View>
            </>
          )}
        </Step>
      );
      break;
    case 7:
      content = (
        <Step n={7} title={t('onboarding.aboutTitle')} hint={t('onboarding.aboutHint')}>
          <T variant="label" muted>
            {t('onboarding.ageGroup')}
          </T>
          <View style={styles.wrap}>
            {AGE_GROUPS.map((a) => (
              <Chip key={a} label={t(`ageGroups.${a}`)} selected={d.ageGroup === a} onPress={() => set('ageGroup', a)} />
            ))}
          </View>
          <T variant="label" muted style={{ marginTop: spacing.md }}>
            {t('onboarding.sex')}
          </T>
          <View style={styles.wrap}>
            {SEXES.map((s) => (
              <Chip key={s} label={t(`sex.${s}`)} selected={d.sex === s} onPress={() => set('sex', s)} />
            ))}
          </View>
        </Step>
      );
      break;
    case 8:
      content = (
        <Step n={8} title={t('onboarding.consentTitle')}>
          <T muted>{t('onboarding.consentText')}</T>
          <Option label={t('onboarding.consentCheck')} selected={!!d.consent} onPress={() => set('consent', !d.consent)} />
          <T variant="small" muted>
            {t('onboarding.disclaimer')}
          </T>
        </Step>
      );
      break;
    case 9:
      content = (
        <Step n={9} title={t('health.title')} hint={t('health.hint')}>
          <HealthStep d={hd} onChange={setHd} />
        </Step>
      );
      break;
    case LAST:
      content = (
        <View style={{ gap: spacing.md }}>
          <T variant="display">{t(preview ? 'onboarding.previewTitle' : `noPlan.${noPlan}.title`)}</T>
          <T muted>
            {preview ? t('onboarding.previewText', { days: preview.days.length, min: profile?.sessionMinutes ?? 0 }) : t(`noPlan.${noPlan}.text`)}
          </T>
          {preview?.hints.map((h) => (
            <T key={h.de} variant="small" muted>
              {h[lang]}
            </T>
          ))}
          <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
            {preview?.days.map((day) => (
              <Card key={day.id} style={{ gap: spacing.xs }}>
                <T variant="h3">{day.title[lang]}</T>
                <T variant="small" muted>
                  {day.exercises
                    .map((e) => exerciseById(e.exerciseId)?.name[lang])
                    .filter(Boolean)
                    .join(' · ')}
                </T>
                <T variant="label" faint>
                  {t('today.duration', { min: day.minutes })}
                </T>
              </Card>
            ))}
          </View>
        </View>
      );
      break;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.progressTrack, { marginTop: insets.top + spacing.md, backgroundColor: colors.surfaceAlt }]}>
        <View style={{ width: `${((step + 1) / (LAST + 1)) * 100}%`, height: '100%', backgroundColor: colors.accent, borderRadius: radius.pill }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, flexGrow: 1 }}>{content}</ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {step > 0 && <Button title={t('common.back')} variant="ghost" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
        <Button
          title={step === 0 ? t('onboarding.start') : step === LAST ? t(preview ? 'onboarding.finish' : 'onboarding.finishNoPlan') : t('common.next')}
          onPress={next}
          disabled={!answered[step]}
          style={{ flex: 2 }}
        />
      </View>
    </View>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  const { t } = useApp();
  return (
    <View style={{ gap: spacing.md }}>
      <T variant="label" muted>
        {t('onboarding.stepOf', { n, total: QUESTIONS })}
      </T>
      <T variant="display">{title}</T>
      {hint ? <T muted>{hint}</T> : null}
      <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>{children}</View>
    </View>
  );
}

function NumberBox({ value, selected, onPress, label }: { value: number; selected: boolean; onPress: () => void; label: string }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.numBox, { backgroundColor: selected ? colors.accent : colors.surface, borderColor: selected ? colors.accent : colors.border }]}
    >
      <T variant="h2" style={{ color: selected ? colors.onAccent : colors.text }}>
        {value}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  progressTrack: { height: 3, marginHorizontal: spacing.xl, borderRadius: radius.pill, overflow: 'hidden' },
  footer: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  numBox: { flex: 1, height: 64, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
