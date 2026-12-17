import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button, Card, Chip, Option, T, type IconName } from '@/components/ui';
import { APP_NAME } from '@/config/brand';
import { exerciseById, type Equipment } from '@/lib/exercises';
import { generatePlan } from '@/lib/planGenerator';
import type { Goal, Level, Location, Profile, Sex, Sport } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

const GOALS: { key: Goal; icon: IconName }[] = [
  { key: 'muscle', icon: 'body-outline' },
  { key: 'fatloss', icon: 'flame-outline' },
  { key: 'strength', icon: 'barbell-outline' },
  { key: 'fitness', icon: 'heart-outline' },
  { key: 'athletic', icon: 'flash-outline' },
];
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const LOCATIONS: { key: Location; icon: IconName }[] = [
  { key: 'gym', icon: 'business-outline' },
  { key: 'home', icon: 'home-outline' },
  { key: 'outdoor', icon: 'sunny-outline' },
];
const EQUIPMENT: Equipment[] = ['dumbbells', 'barbell', 'machines', 'kettlebell', 'bands', 'pullupbar', 'medball'];
const DEFAULT_EQUIPMENT: Record<Location, Equipment[]> = {
  gym: ['dumbbells', 'barbell', 'machines', 'pullupbar', 'medball', 'kettlebell'],
  home: ['dumbbells', 'bands'],
  outdoor: ['pullupbar'],
};
const SEXES: Sex[] = ['male', 'female', 'diverse'];
const SPORTS: { key: Sport; icon: IconName }[] = [
  { key: 'none', icon: 'remove-circle-outline' },
  { key: 'football', icon: 'american-football-outline' },
  { key: 'combat', icon: 'hand-left-outline' },
];

const STEPS = 9;

export default function Onboarding() {
  const { t, colors, lang, setSettings, completeOnboarding, profile: existing } = useApp();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(existing ? 1 : 0);
  const [p, setP] = useState<Profile>(
    existing ?? {
      goal: 'muscle',
      level: 'beginner',
      daysPerWeek: 3,
      location: 'gym',
      equipment: DEFAULT_EQUIPMENT.gym,
      age: 25,
      weightKg: 80,
      heightCm: 180,
      sex: 'male',
      sport: 'none',
      position: '',
      healthConsent: false,
    },
  );
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((prev) => ({ ...prev, [k]: v }));
  const preview = useMemo(() => (step === STEPS - 1 ? generatePlan(p) : null), [step, p]);

  const canContinue = step !== 7 || p.healthConsent;
  const next = () => {
    if (step < STEPS - 1) setStep(step + 1);
    else {
      completeOnboarding(p);
      router.replace('/');
    }
  };

  const numberField = (label: string, unit: string, value: number, onChange: (n: number) => void) => (
    <View style={{ flex: 1, gap: spacing.xs }}>
      <T variant="label" muted>
        {label}
      </T>
      <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TextInput
          accessibilityLabel={label}
          keyboardType="numeric"
          value={String(value || '')}
          onChangeText={(s) => onChange(Number(s.replace(',', '.')) || 0)}
          style={[font.number, { color: colors.text, flex: 1, paddingVertical: spacing.md }]}
        />
        <T muted>{unit}</T>
      </View>
    </View>
  );

  let content: React.ReactNode = null;
  switch (step) {
    case 0:
      content = (
        <View style={{ gap: spacing.xl, paddingTop: spacing.xl, flex: 1 }}>
          <SpeedLines color={colors.accent} />
          <T variant="hero" accent style={{ fontSize: 72, lineHeight: 70 }}>
            {APP_NAME}
          </T>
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
        </View>
      );
      break;
    case 1:
      content = (
        <Step title={t('onboarding.goalTitle')}>
          {GOALS.map((g) => (
            <Option key={g.key} icon={g.icon} label={t(`goals.${g.key}`)} selected={p.goal === g.key} onPress={() => set('goal', g.key)} />
          ))}
        </Step>
      );
      break;
    case 2:
      content = (
        <Step title={t('onboarding.levelTitle')}>
          {LEVELS.map((l) => (
            <Option key={l} label={t(`levels.${l}`)} hint={t(`levels.${l}Hint`)} selected={p.level === l} onPress={() => set('level', l)} />
          ))}
        </Step>
      );
      break;
    case 3:
      content = (
        <Step title={t('onboarding.daysTitle')}>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {[2, 3, 4, 5, 6].map((d) => (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${d} ${t('onboarding.daysUnit')}`}
                onPress={() => set('daysPerWeek', d)}
                style={[
                  styles.dayBox,
                  {
                    backgroundColor: p.daysPerWeek === d ? colors.accent : colors.surface,
                    borderColor: p.daysPerWeek === d ? colors.accent : colors.border,
                  },
                ]}
              >
                <T variant="display" style={{ color: p.daysPerWeek === d ? colors.onAccent : colors.text }}>
                  {d}
                </T>
              </Pressable>
            ))}
          </View>
          <T muted>
            {p.daysPerWeek} {t('onboarding.daysUnit')}
          </T>
        </Step>
      );
      break;
    case 4:
      content = (
        <Step title={t('onboarding.locationTitle')}>
          {LOCATIONS.map((l) => (
            <Option
              key={l.key}
              icon={l.icon}
              label={t(`locations.${l.key}`)}
              selected={p.location === l.key}
              onPress={() => setP((prev) => ({ ...prev, location: l.key, equipment: DEFAULT_EQUIPMENT[l.key] }))}
            />
          ))}
          <T variant="h3" style={{ marginTop: spacing.md }}>
            {t('onboarding.equipmentTitle')}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {EQUIPMENT.map((e) => {
              const on = p.equipment.includes(e);
              return (
                <Chip
                  key={e}
                  label={t(`equipment.${e}`)}
                  selected={on}
                  onPress={() => set('equipment', on ? p.equipment.filter((x) => x !== e) : [...p.equipment, e])}
                />
              );
            })}
          </View>
        </Step>
      );
      break;
    case 5:
      content = (
        <Step title={t('onboarding.bodyTitle')} hint={t('onboarding.bodyHint')}>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {numberField(t('onboarding.age'), t('common.years'), p.age, (n) => set('age', n))}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {numberField(t('onboarding.weight'), 'kg', p.weightKg, (n) => set('weightKg', n))}
            {numberField(t('onboarding.height'), 'cm', p.heightCm, (n) => set('heightCm', n))}
          </View>
          <T variant="label" muted>
            {t('onboarding.sex')}
          </T>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {SEXES.map((s) => (
              <Chip key={s} label={t(`sex.${s}`)} selected={p.sex === s} onPress={() => set('sex', s)} />
            ))}
          </View>
        </Step>
      );
      break;
    case 6:
      content = (
        <Step title={t('onboarding.sportTitle')} hint={t('onboarding.sportHint')}>
          {SPORTS.map((s) => (
            <Option key={s.key} icon={s.icon} label={t(`sports.${s.key}`)} selected={p.sport === s.key} onPress={() => set('sport', s.key)} />
          ))}
          {p.sport !== 'none' && (
            <View style={{ gap: spacing.xs }}>
              <T variant="label" muted>
                {t('onboarding.position')}
              </T>
              <TextInput
                value={p.position}
                onChangeText={(s) => set('position', s)}
                placeholder={t('onboarding.positionPlaceholder')}
                placeholderTextColor={colors.textMuted}
                style={[font.body, styles.inputWrap, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, paddingVertical: spacing.md }]}
              />
            </View>
          )}
        </Step>
      );
      break;
    case 7:
      content = (
        <Step title={t('onboarding.consentTitle')}>
          <T muted>{t('onboarding.consentText')}</T>
          <Option label={t('onboarding.consentCheck')} selected={p.healthConsent} onPress={() => set('healthConsent', !p.healthConsent)} />
          <T variant="small" muted>
            {t('onboarding.disclaimer')}
          </T>
        </Step>
      );
      break;
    case 8:
      content = (
        <Step title={t('onboarding.previewTitle')} hint={t('onboarding.previewText', { days: preview?.days.length ?? 0 })}>
          {preview?.days.map((d) => (
            <Card key={d.id} style={{ gap: spacing.xs }}>
              <T variant="h3">{d.title[lang]}</T>
              <T variant="small" muted>
                {d.exercises.map((e) => exerciseById(e.exerciseId)?.name[lang]).filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
        </Step>
      );
      break;
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.progressTrack, { marginTop: insets.top + spacing.md, backgroundColor: colors.surfaceAlt }]}>
        <View style={{ width: `${((step + 1) / STEPS) * 100}%`, height: '100%', backgroundColor: colors.accent, borderRadius: radius.pill }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {content}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {step > 0 && <Button title={t('common.back')} variant="ghost" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
        <Button
          title={step === 0 ? t('onboarding.start') : step === STEPS - 1 ? t('onboarding.finish') : t('common.next')}
          onPress={next}
          disabled={!canContinue}
          style={{ flex: 2 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function Step({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <T variant="display">{title}</T>
      {hint ? <T muted>{hint}</T> : null}
      <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  progressTrack: { height: 3, marginHorizontal: spacing.xl, borderRadius: radius.pill, overflow: 'hidden' },
  footer: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  dayBox: { flex: 1, height: 88, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.lg, borderColor: 'transparent' },
});

/** Dezente Speed-Lines als Markengrafik */
function SpeedLines({ color }: { color: string }) {
  return (
    <Svg width="100%" height={90} viewBox="0 0 320 90" preserveAspectRatio="xMinYMid meet">
      {[0, 1, 2, 3, 4].map((i) => (
        <Path key={i} d={`M${10 + i * 18},${80 - i * 4} L${120 + i * 40},${10 + i * 6}`} stroke={color} strokeOpacity={0.9 - i * 0.17} strokeWidth={6 - i} strokeLinecap="round" />
      ))}
    </Svg>
  );
}
