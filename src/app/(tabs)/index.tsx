import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ReadinessRing } from '@/components/ReadinessRing';
import { Button, Card, Divider, Metric, ProgressBar, Screen, Section, T } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { exerciseById } from '@/lib/exercises';
import { isDeloadWeek, nextPlanDay, nutritionTargets } from '@/lib/planGenerator';
import { adviceFor, checkInFor, readinessLevel, readinessScore } from '@/lib/readiness';
import { logsThisWeek, weekStreak } from '@/lib/stats';
import { dailyTip } from '@/lib/tips';
import { todayKey, useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

const WEEKDAYS = { de: ['M', 'D', 'M', 'D', 'F', 'S', 'S'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] };

/** Begrüßung nach Uhrzeit: 5–10 Morgen, 11–17 Tag, 18–21 Abend, sonst Nacht. */
export function greetingKey(hour: number) {
  if (hour >= 5 && hour < 11) return 'today.morning';
  if (hour >= 11 && hour < 18) return 'today.afternoon';
  if (hour >= 18 && hour < 22) return 'today.evening';
  return 'today.night';
}

export default function Today() {
  const { t, lang, colors, scheme, plan, profile, logs, water, checkins } = useApp();
  const checkIn = checkInFor(checkins);
  if (!plan || !profile) return null;

  const now = new Date();
  // Der Plan ist eine Reihenfolge: verpasste Tage verschieben ihn einfach.
  const day = nextPlanDay(plan, logs);
  const doneToday = logs.some((l) => l.date.slice(0, 10) === todayKey());
  const week = logsThisWeek(logs);
  const weekGoal = plan.days.length;
  const todayIdx = (now.getDay() + 6) % 7;
  const targets = nutritionTargets(profile);
  const waterMl = water.date === todayKey() ? water.ml : 0;
  const hour = now.getHours();
  const greeting = t(greetingKey(hour));
  const dateLabel = now.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const deload = isDeloadWeek(plan, profile, now);
  const freshWeek = week.length === 0 && logs.length > 0;

  const heroGradient: [string, string] = scheme === 'dark' ? ['#2A160C', colors.surface] : ['#FCE6DB', colors.surface];
  const openDay = () => router.push({ pathname: '/workout/[day]', params: { day: day.id } });

  return (
    <Screen eyebrow={dateLabel} title={greeting}>
      {/* Nächstes Training */}
      <LinearGradient colors={heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={{ gap: spacing.sm }}>
          <T variant="label" accent>
            {doneToday ? t('today.doneToday') : t('today.nextWorkout')}
          </T>
          <T variant="display" style={{ maxWidth: '85%' }}>
            {day.title[lang]}
          </T>
          {freshWeek && !doneToday && <T muted>{t('today.newWeek')}</T>}
          {day.note && (
            <T variant="small" muted>
              {day.note[lang]}
            </T>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.lg }}>
          <MetaItem icon="time-outline" text={t('today.duration', { min: day.minutes })} />
          <MetaItem icon="layers-outline" text={t('today.exercises', { count: day.exercises.length })} />
        </View>
        <View style={{ gap: 6 }}>
          {day.exercises.slice(0, 3).map((e) => (
            <T key={e.exerciseId} variant="small" muted numberOfLines={1}>
              {exerciseById(e.exerciseId)?.name[lang]}
            </T>
          ))}
        </View>
        {deload && (
          <T variant="small" accent>
            {t('today.deload')}
          </T>
        )}
        <Button title={t('today.start')} icon="arrow-forward" variant={doneToday ? 'secondary' : 'primary'} onPress={openDay} />
      </LinearGradient>

      {/* Büro-Pause für Alltag „Viel im Sitzen“ */}
      {profile.lifestyle === 'sitting' && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/office-break')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Ionicons name="cafe-outline" size={22} color={colors.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">{t('today.officeBreak')}</T>
              <T variant="small" muted>
                {t('today.officeBreakText')}
              </T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        </Pressable>
      )}

      {/* Recovery: Tagesform */}
      <Pressable accessibilityRole="button" onPress={() => router.push('/recovery')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          {checkIn ? (
            <ReadinessRing score={readinessScore(checkIn)} size={56} stroke={6} />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.recoverySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="pulse-outline" size={22} color={colors.recovery} />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3">{checkIn ? t(`recovery.levels.${readinessLevel(readinessScore(checkIn))}`) : t('recovery.homeTitle')}</T>
            <T variant="small" muted numberOfLines={3}>
              {checkIn ? t(`recovery.advice.${adviceFor(checkIn)}`) : t('recovery.homePrompt')}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Card>
      </Pressable>

      {/* Woche: Zielzahl statt Pflicht-Tage */}
      <Section title={t('today.weekGoal', { done: week.length, total: weekGoal })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {WEEKDAYS[lang].map((d, i) => {
            const suggested = plan.suggestedWeekdays.includes(i);
            const trained = week.some((l) => (new Date(l.date).getDay() + 6) % 7 === i);
            const isToday = i === todayIdx;
            return (
              <View key={i} style={{ alignItems: 'center', gap: spacing.sm }}>
                <View
                  style={[
                    styles.weekBar,
                    {
                      backgroundColor: trained ? colors.accent : suggested ? colors.surfaceAlt : 'transparent',
                      borderColor: isToday ? colors.text : suggested || trained ? 'transparent' : colors.line,
                    },
                  ]}
                >
                  {trained && <Ionicons name="checkmark" size={16} color={colors.onAccent} />}
                </View>
                <T variant="label" muted={!isToday} style={{ letterSpacing: 0 }}>
                  {d}
                </T>
              </View>
            );
          })}
        </View>
        {plan.hints.map((h) => (
          <T key={h.de} variant="small" muted>
            {h[lang]}
          </T>
        ))}
      </Section>

      <Card style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
        <Metric label={t('today.streak')} value={String(weekStreak(logs))} unit={t('today.weeks')} />
        <Divider vertical />
        <Metric label={t('progress.workouts')} value={`${week.length}/${weekGoal}`} />
      </Card>

      {/* Ernährung */}
      {FEATURES.nutrition && targets && (
        <Section title={t('today.nutritionTargets')}>
          <Card style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <T variant="number">{targets.kcal.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')}</T>
              <T variant="small" muted>
                kcal
              </T>
            </View>
            <MacroRow label={t('nutrition.protein')} value={`${targets.protein} g`} progress={0} />
            <MacroRow label={t('nutrition.water')} value={`${(waterMl / 1000).toFixed(1)} / ${(targets.waterMl / 1000).toFixed(1)} l`} progress={waterMl / targets.waterMl} />
          </Card>
        </Section>
      )}

      {/* Coach */}
      {FEATURES.coach && (
        <Pressable onPress={() => router.push('/coach')} accessibilityRole="button">
          <View style={[styles.tip, { borderLeftColor: colors.accent }]}>
            <T variant="label" accent>
              {t('today.coachTip')}
            </T>
            <T variant="h3" style={{ fontFamily: font.h3.fontFamily }}>
              {dailyTip(profile, lang)}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T variant="small" muted>
                {t('coach.title')}
              </T>
              <Ionicons name="arrow-forward" size={14} color={colors.textMuted} />
            </View>
          </View>
        </Pressable>
      )}
    </Screen>
  );
}

function MetaItem({ icon, text }: { icon: 'time-outline' | 'layers-outline'; text: string }) {
  const { colors } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <T variant="small" muted>
        {text}
      </T>
    </View>
  );
}

function MacroRow({ label, value, progress }: { label: string; value: string; progress: number }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T variant="small" muted>
          {label}
        </T>
        <T variant="small">{value}</T>
      </View>
      <ProgressBar progress={progress} height={4} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg, overflow: 'hidden' },
  ghostNumber: {
    position: 'absolute',
    right: -6,
    top: -18,
    fontFamily: font.hero.fontFamily,
    fontSize: 150,
    lineHeight: 160,
    opacity: 0.06,
  },
  weekBar: { width: 38, height: 38, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tip: { borderLeftWidth: 3, paddingLeft: spacing.lg, gap: spacing.sm, paddingVertical: spacing.xs },
});
