import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MoveDemo } from '@/components/MoveDemo';
import { Button, IconButton, ProgressBar, Screen, T } from '@/components/ui';
import { areaOfPattern } from '@/lib/areas';
import { exerciseById } from '@/lib/exercises';
import { estimateMinutes, isDeloadWeek } from '@/lib/planGenerator';
import { lastSetsFor } from '@/lib/stats';
import type { LoggedSet } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

export default function Workout() {
  const { day: dayId, light } = useLocalSearchParams<{ day: string; light?: string }>();
  const { t, lang, colors, plan, profile, logs, addLog } = useApp();
  const insets = useSafeAreaInsets();
  const day = plan?.days.find((d) => d.id === dayId);
  const startedAt = useRef(Date.now());

  // Alltag „Körperlich schwer“: jede 4. Woche 1 Satz weniger
  // Leichter trainieren: Entlastungswoche oder Empfehlung aus dem Recovery-Tages-Check
  const deload = (!!plan && !!profile && isDeloadWeek(plan, profile)) || light === '1';
  const [sets, setSets] = useState<Record<string, LoggedSet[]>>(() => {
    const init: Record<string, LoggedSet[]> = {};
    day?.exercises.forEach((e) => {
      const last = lastSetsFor(logs, e.exerciseId);
      const count = deload ? Math.max(2, e.sets - 1) : e.sets;
      init[e.exerciseId] = Array.from({ length: count }, (_, i) => ({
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

  const all = Object.values(sets).flat();
  const doneCount = all.filter((s) => s.done).length;

  const update = (exId: string, i: number, patch: Partial<LoggedSet>) =>
    setSets((prev) => ({ ...prev, [exId]: prev[exId].map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  // Ohne erledigten Satz wird nichts gespeichert (sonst zählt ein leeres Training als erledigt)
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [demoOpen, setDemoOpen] = useState<Record<string, boolean>>({});

  const finish = () => {
    if (doneCount === 0) {
      setConfirmEmpty(true);
      return;
    }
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
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.md, backgroundColor: colors.bg }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <IconButton icon="close" label={t('common.cancel')} onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <T variant="h1" numberOfLines={1}>
              {day.title[lang]}
            </T>
            <T variant="label" muted>
              {t('workout.progress', { done: doneCount, total: all.length })} · {t('today.duration', { min: estimateMinutes(day) })}
              {deload ? ` · ${light === '1' ? t('workout.lighter') : t('today.deload')}` : ''}
            </T>
          </View>
        </View>
        <ProgressBar progress={all.length ? doneCount / all.length : 0} height={4} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 180, gap: spacing.xxl }} keyboardShouldPersistTaps="handled">
        {day.exercises.map((e, idx) => {
          const ex = exerciseById(e.exerciseId);
          const timed = !!ex?.timed;
          // kg-Feld nur bei Übungen mit Zusatzgewicht
          const weighted = !timed && !!ex?.needs.some((q) => ['dumbbells', 'barbell', 'machines', 'kettlebell', 'medball'].includes(q));
          // Ablauf automatisch bei der Übung zeigen, die gerade dran ist
          const currentId = day.exercises.find((x) => sets[x.exerciseId]?.some((st) => !st.done))?.exerciseId;
          const showDemo = demoOpen[e.exerciseId] ?? e.exerciseId === currentId;
          return (
            <View key={e.exerciseId} style={{ gap: spacing.md }}>
              <View style={{ gap: 4 }}>
                <T variant="label" faint>
                  {t('workout.exerciseOf', { n: idx + 1, total: day.exercises.length })}
                </T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t('library.details')}
                  onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                >
                  <T variant="h2" style={{ flexShrink: 1 }}>
                    {ex?.name[lang]}
                  </T>
                  <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
                </Pressable>
                <T variant="small" muted>
                  {t('workout.target', { sets: sets[e.exerciseId]?.length ?? e.sets, reps: timed ? `${e.reps} s` : e.reps })}
                  {ex?.perSide ? ` ${t('workout.perSide')}` : ''} · {t('workout.rest')} {e.restSec} s
                </T>
              </View>
              {ex && (
                <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: spacing.md, gap: spacing.xs }}>
                  {showDemo && <MoveDemo exerciseId={e.exerciseId} color={colors[areaOfPattern(ex.pattern)]} height={170} />}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDemoOpen((p) => ({ ...p, [e.exerciseId]: !showDemo }))}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 }}
                  >
                    <Ionicons name={showDemo ? 'chevron-up' : 'play-circle-outline'} size={18} color={colors.accentText} />
                    <T variant="label" accent>
                      {showDemo ? t('demo.hide') : t('demo.show')}
                    </T>
                  </Pressable>
                </View>
              )}
              <View style={[styles.table, { backgroundColor: colors.surface }]}>
                <View style={styles.row}>
                  <T variant="label" faint style={[styles.colSet, { letterSpacing: 0 }]}>
                    #
                  </T>
                  {weighted && (
                    <T variant="label" faint style={styles.col}>
                      {t('workout.weight')}
                    </T>
                  )}
                  <T variant="label" faint style={styles.col}>
                    {timed ? t('workout.seconds') : t('workout.reps')}
                  </T>
                  <View style={styles.colCheck} />
                </View>
                {sets[e.exerciseId]?.map((s, i) => (
                  <View key={i} style={[styles.row, styles.setRow, s.done && { backgroundColor: colors.accentSoft }]}>
                    <T variant="numberSm" style={[styles.colSet, { color: s.done ? colors.accentText : colors.textMuted }]}>
                      {i + 1}
                    </T>
                    {weighted && (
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
                      style={[styles.check, { backgroundColor: s.done ? colors.accent : colors.surfaceAlt }]}
                    >
                      <Ionicons name="checkmark" size={22} color={s.done ? colors.onAccent : colors.textFaint} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        {/* Beweglichkeit am Ende (Alltags-Regeln) */}
        {day.cooldown.length > 0 && (
          <View style={{ gap: spacing.md }}>
            <T variant="h2">{t('workout.cooldown')}</T>
            {day.cooldown.map((c) => {
              const ex = exerciseById(c.exerciseId);
              return (
                <View key={c.exerciseId} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
                  <T style={{ flex: 1 }}>{ex?.name[lang]}</T>
                  <T muted>
                    {ex?.timed ? `${c.reps} s` : `${c.reps}×`}
                    {ex?.perSide ? ` ${t('workout.perSide')}` : ''}
                  </T>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg, backgroundColor: colors.bg }]}>
        {restLeft > 0 && (
          <Pressable onPress={() => setRestLeft(0)} accessibilityRole="button" style={[styles.rest, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Ionicons name="timer-outline" size={18} color={colors.accentText} />
            <T variant="label" muted style={{ flex: 1 }}>
              {t('workout.rest')}
            </T>
            <T variant="numberSm" accent>
              {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, '0')}
            </T>
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        {confirmEmpty && doneCount === 0 ? (
          <View style={{ gap: spacing.sm }}>
            <T muted>{t('workout.emptyConfirm')}</T>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button title={t('workout.keepGoing')} variant="secondary" onPress={() => setConfirmEmpty(false)} style={{ flex: 1 }} />
              <Button title={t('workout.leaveWithoutSaving')} variant="ghost" onPress={() => router.back()} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Button title={t('workout.finish')} icon="flag" onPress={finish} variant={doneCount ? 'primary' : 'secondary'} />
        )}
      </View>
    </View>
  );
}

function NumberInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { colors, lang } = useApp();
  // Eingabetext separat halten, damit "2," beim Tippen von 2,5 nicht verschwindet
  const shown = value ? (lang === 'de' ? String(value).replace('.', ',') : String(value)) : '';
  const [text, setText] = useState(shown);
  useEffect(() => {
    if (Number(text.replace(',', '.')) !== value) setText(shown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType="decimal-pad"
      selectTextOnFocus
      value={text}
      placeholder="–"
      placeholderTextColor={colors.textFaint}
      onChangeText={(s) => {
        const clean = s.replace(/[^0-9.,]/g, '');
        setText(clean);
        onChange(Number(clean.replace(',', '.')) || 0);
      }}
      style={[font.numberSm, styles.col, styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
    />
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.md },
  table: { borderRadius: radius.lg, padding: spacing.sm, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  setRow: { paddingVertical: 6, borderRadius: radius.md },
  colSet: { width: 36, textAlign: 'center' },
  col: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: 'center' },
  colCheck: { width: 48 },
  input: { height: 48, borderRadius: radius.sm },
  check: { width: 48, height: 48, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md },
  rest: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1 },
});
