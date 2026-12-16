import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Ring, Screen, Stat, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { nutritionTargets, todayPlanDay, trainingWeekdays } from '@/lib/planGenerator';
import { logsThisWeek, weekStreak } from '@/lib/stats';
import { dailyTip } from '@/lib/tips';
import { todayKey, useApp } from '@/state/AppState';
import { radius, spacing } from '@/theme/colors';

const WEEKDAYS = { de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] };

export default function Today() {
  const { t, lang, colors, plan, profile, logs, water } = useApp();
  if (!plan || !profile) return null;

  const day = todayPlanDay(plan);
  const doneToday = logs.some((l) => l.date.slice(0, 10) === todayKey());
  const week = logsThisWeek(logs);
  const slots = trainingWeekdays(plan.days.length);
  const todayIdx = (new Date().getDay() + 6) % 7;
  const targets = nutritionTargets(profile);
  const waterMl = water.date === todayKey() ? water.ml : 0;

  return (
    <Screen title={t('tabs.today')}>
      <Card style={{ borderColor: colors.accent }}>
        <T variant="label" accent>
          {t('today.todayWorkout')}
        </T>
        {day ? (
          <>
            <T variant="h2">{day.title[lang]}</T>
            <T muted>
              {t('today.exercises', { count: day.exercises.length })} ·{' '}
              {day.exercises
                .slice(0, 3)
                .map((e) => exerciseById(e.exerciseId)?.name[lang])
                .join(', ')}
            </T>
            <Button
              title={doneToday ? `✓ ${t('common.done')}` : t('today.start')}
              icon={doneToday ? undefined : 'play'}
              variant={doneToday ? 'secondary' : 'primary'}
              onPress={() => router.push({ pathname: '/workout/[day]', params: { day: day.id } })}
            />
          </>
        ) : (
          <>
            <T variant="h2">{t('today.restDay')}</T>
            <T muted>{t('today.restDayText')}</T>
          </>
        )}
      </Card>

      <Card>
        <T variant="label" muted>
          {t('today.thisWeek')}
        </T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {WEEKDAYS[lang].map((d, i) => {
            const planned = slots.includes(i);
            const trained = week.some((l) => (new Date(l.date).getDay() + 6) % 7 === i);
            return (
              <View key={d} style={{ alignItems: 'center', gap: spacing.xs }}>
                <T variant="small" muted={i !== todayIdx}>
                  {d}
                </T>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: trained ? colors.accent : planned ? colors.surfaceAlt : 'transparent',
                    borderWidth: i === todayIdx ? 2 : 0,
                    borderColor: colors.accentText,
                  }}
                >
                  {trained && <Ionicons name="checkmark" size={18} color={colors.onAccent} />}
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Stat label={t('today.streak')} value={`${weekStreak(logs)} ${t('today.weeks')}`} />
          <Stat label={t('progress.workouts')} value={`${week.length}/${plan.days.length}`} />
        </View>
      </Card>

      <Card>
        <T variant="label" muted>
          {t('today.nutritionTargets')}
        </T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <Ring progress={0} label={t('nutrition.calories')} value={`${targets.kcal}`} />
          <Ring progress={0} label={t('nutrition.protein')} value={`${targets.protein} g`} />
          <Ring progress={waterMl / targets.waterMl} label={t('nutrition.water')} value={`${(waterMl / 1000).toFixed(1)} l`} />
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Ionicons name="sparkles" size={18} color={colors.accentText} />
          <T variant="label" accent>
            {t('today.coachTip')}
          </T>
        </View>
        <T>{dailyTip(profile, lang)}</T>
        <Button title={t('coach.title')} variant="ghost" icon="chatbubbles-outline" onPress={() => router.push('/coach')} />
      </Card>
    </Screen>
  );
}
