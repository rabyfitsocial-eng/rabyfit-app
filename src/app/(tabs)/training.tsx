import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, Screen, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Training() {
  const { t, lang, colors, plan, regeneratePlan } = useApp();
  if (!plan) return null;

  return (
    <Screen title={t('tabs.training')}>
      <T variant="label" muted>
        {t('training.yourPlan')}
      </T>
      {plan.days.map((day, i) => (
        <Pressable
          key={day.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/workout/[day]', params: { day: day.id } })}
        >
          <Card style={day.focus === 'athletic' ? { borderColor: colors.accent } : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="small" muted>
                  {t('training.day', { n: i + 1 })}
                  {day.focus === 'athletic' ? ` · ${t('training.athletics')}` : ''}
                </T>
                <T variant="h3">{day.title[lang]}</T>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </View>
            <View style={{ gap: spacing.xs }}>
              {day.exercises.map((e) => {
                const ex = exerciseById(e.exerciseId);
                return (
                  <View key={e.exerciseId} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T variant="small" style={{ flex: 1 }}>
                      {ex?.name[lang]}
                    </T>
                    <T variant="small" muted>
                      {e.sets} × {ex?.timed ? `${e.reps} s` : e.reps}
                    </T>
                  </View>
                );
              })}
            </View>
          </Card>
        </Pressable>
      ))}
      <Button title={t('training.regenerate')} variant="ghost" icon="refresh" onPress={regeneratePlan} />
    </Screen>
  );
}
