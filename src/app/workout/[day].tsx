import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Screen, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { lastSetsFor } from '@/lib/stats';
import type { LoggedSet } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

export default function Workout() {
  const { day: dayId } = useLocalSearchParams<{ day: string }>();
  const { t, lang, colors, plan, logs, addLog } = useApp();
  const day = plan?.days.find((d) => d.id === dayId);
  const startedAt = useRef(Date.now());

  const [sets, setSets] = useState<Record<string, LoggedSet[]>>(() => {
    const init: Record<string, LoggedSet[]> = {};
    day?.exercises.forEach((e) => {
      const last = lastSetsFor(logs, e.exerciseId);
      init[e.exerciseId] = Array.from({ length: e.sets }, (_, i) => ({
        reps: last?.[i]?.reps ?? e.reps,
        weight: last?.[i]?.weight ?? 0,
        done: false,
      }));
    });
    return init;
  });

  const [restLeft, setRestLeft] = useState(0);
  useEffect(() => {
    if (restLeft <= 0) return;
    const id = setTimeout(() => setRestLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [restLeft]);

  if (!day) {
    return (
      <Screen showHeaderActions={false} onBack={() => router.back()}>
        <T>{t('workout.notFound')}</T>
      </Screen>
    );
  }

  const update = (exId: string, i: number, patch: Partial<LoggedSet>) =>
    setSets((prev) => ({ ...prev, [exId]: prev[exId].map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  const finish = () => {
    addLog({
      id: `${Date.now()}`,
      dayId: day.id,
      date: new Date().toISOString(),
      durationMin: Math.max(1, Math.round((Date.now() - startedAt.current) / 60000)),
      exercises: day.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: sets[e.exerciseId] })),
    });
    router.back();
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen title={day.title[lang]} showHeaderActions={false} onBack={() => router.back()}>
        {day.exercises.map((e) => {
          const ex = exerciseById(e.exerciseId);
          const timed = !!ex?.timed;
          return (
            <Card key={e.exerciseId}>
              <View style={{ gap: 2 }}>
                <T variant="h3">{ex?.name[lang]}</T>
                <T variant="small" muted>
                  {t('workout.target', { sets: e.sets, reps: timed ? `${e.reps} s` : e.reps })} · {t('workout.rest')} {e.restSec} s
                </T>
              </View>
              <View style={styles.row}>
                <T variant="label" muted style={styles.colSet}>
                  {t('workout.set')}
                </T>
                {!timed && (
                  <T variant="label" muted style={styles.col}>
                    {t('workout.weight')}
                  </T>
                )}
                <T variant="label" muted style={styles.col}>
                  {timed ? t('workout.seconds') : t('workout.reps')}
                </T>
                <View style={styles.colCheck} />
              </View>
              {sets[e.exerciseId]?.map((s, i) => (
                <View key={i} style={[styles.row, { opacity: s.done ? 0.6 : 1 }]}>
                  <T variant="h3" style={styles.colSet}>
                    {i + 1}
                  </T>
                  {!timed && (
                    <NumberInput value={s.weight} onChange={(n) => update(e.exerciseId, i, { weight: n })} label={`${t('workout.weight')} ${i + 1}`} />
                  )}
                  <NumberInput value={s.reps} onChange={(n) => update(e.exerciseId, i, { reps: n })} label={`${t('workout.reps')} ${i + 1}`} />
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: s.done }}
                    hitSlop={8}
                    onPress={() => {
                      update(e.exerciseId, i, { done: !s.done });
                      if (!s.done) setRestLeft(e.restSec);
                    }}
                    style={[
                      styles.check,
                      { backgroundColor: s.done ? colors.accent : colors.surfaceAlt, borderColor: s.done ? colors.accent : colors.border },
                    ]}
                  >
                    <Ionicons name="checkmark" size={22} color={s.done ? colors.onAccent : colors.textMuted} />
                  </Pressable>
                </View>
              ))}
            </Card>
          );
        })}
        <Button title={t('workout.finish')} icon="flag" onPress={finish} />
      </Screen>
      {restLeft > 0 && (
        <Pressable
          onPress={() => setRestLeft(0)}
          style={[styles.restBar, { backgroundColor: colors.accent }]}
          accessibilityRole="button"
        >
          <Ionicons name="timer-outline" size={20} color={colors.onAccent} />
          <T variant="h3" style={{ color: colors.onAccent }}>
            {t('workout.restRunning', { s: restLeft })}
          </T>
          <Ionicons name="close" size={20} color={colors.onAccent} />
        </Pressable>
      )}
    </View>
  );
}

function NumberInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { colors } = useApp();
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType="numeric"
      selectTextOnFocus
      value={value ? String(value) : ''}
      placeholder="0"
      placeholderTextColor={colors.textMuted}
      onChangeText={(s) => onChange(Number(s.replace(',', '.')) || 0)}
      style={[font.h3, styles.col, styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  colSet: { width: 36, textAlign: 'center' },
  col: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: 'center' },
  colCheck: { width: 44 },
  input: { height: 44, borderRadius: radius.sm },
  check: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  restBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.pill,
  },
});
