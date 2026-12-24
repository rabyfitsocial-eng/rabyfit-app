import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MoveDemo } from "@/components/MoveDemo";
import { Button, IconButton, ProgressBar, Screen, T } from "@/components/ui";
import { areaOfPattern } from "@/lib/areas";
import { exerciseById } from "@/lib/exercises";
import {
  estimateMinutes,
  fitDayToMinutes,
  isDeloadWeek,
} from "@/lib/planGenerator";
import { recentSetsFor } from "@/lib/stats";
import { visionKindFor } from "@/lib/pose/rules";
import { onVision, takeVision, type VisionHandoff } from "@/lib/pose/visionBus";
import {
  alternativesFor,
  RIR_OPTIONS,
  rirLabel,
  rpeLabel,
  suggestNext,
} from "@/lib/training";
import type { LoggedSet, PlannedExercise, SessionMinutes } from "@/lib/types";
import { useApp } from "@/state/AppState";
import { font, radius, spacing } from "@/theme/colors";

export default function Workout() {
  const { day: dayId, light } = useLocalSearchParams<{
    day: string;
    light?: string;
  }>();
  const { t, lang, colors, plan, profile, logs, addLog, settings } = useApp();
  const insets = useSafeAreaInsets();
  const baseDay = plan?.days.find((d) => d.id === dayId);
  const startedAt = useRef(Date.now());

  // Alltag „Körperlich schwer“: jede 4. Woche 1 Satz weniger
  // Leichter trainieren: Entlastungswoche oder Empfehlung aus dem Recovery-Tages-Check
  const deload =
    (!!plan && !!profile && isDeloadWeek(plan, profile)) || light === "1";

  // Trainingssteuerung: verfügbare Zeit heute und getauschte Übungen
  const [minutes, setMinutes] = useState<SessionMinutes | null>(null);
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [swapOpen, setSwapOpen] = useState<string | null>(null);
  const fitted =
    baseDay && minutes ? fitDayToMinutes(baseDay, minutes) : baseDay;
  const day = fitted && {
    ...fitted,
    exercises: fitted.exercises.map((e) =>
      swaps[e.exerciseId] ? { ...e, exerciseId: swaps[e.exerciseId] } : e,
    ),
  };

  const buildSets = (e: PlannedExercise): LoggedSet[] => {
    const next = suggestNext(e, recentSetsFor(logs, e.exerciseId), {
      lowReadiness: light === "1",
      steps: settings.weightSteps,
    });
    const count = deload ? Math.max(2, e.sets - 1) : e.sets;
    return Array.from({ length: count }, () => ({
      reps: next.reps,
      weight: next.weight,
      done: false,
    }));
  };
  const [sets, setSets] = useState<Record<string, LoggedSet[]>>(() => {
    const init: Record<string, LoggedSet[]> = {};
    day?.exercises.forEach((e) => (init[e.exerciseId] = buildSets(e)));
    return init;
  });
  const trimmed = useRef<Record<string, LoggedSet[]>>({});
  // Neue Übungen (Zeitwahl, Tausch) bekommen ihre Sätze nach; erledigte Sätze bleiben erhalten
  useEffect(() => {
    if (!day) return;
    setSets((prev) => {
      const out: Record<string, LoggedSet[]> = {};
      day.exercises.forEach((e) => {
        // Eingetragene Werte bleiben erhalten; nur die Anzahl der Sätze passt sich an (Zeitwahl)
        const had = prev[e.exerciseId];
        if (!had) {
          out[e.exerciseId] = buildSets(e);
          return;
        }
        const count = Math.max(
          deload ? Math.max(2, e.sets - 1) : e.sets,
          had.filter((x) => x.done).length,
        );
        const last = had[had.length - 1];
        if (count <= had.length) {
          // Weggefallene Sätze merken, damit sie bei „voll“ mit ihren Werten zurückkommen
          if (count < had.length)
            trimmed.current[e.exerciseId] = had.slice(count);
          out[e.exerciseId] = had.slice(0, count);
          return;
        }
        const back = trimmed.current[e.exerciseId] ?? [];
        const extra = Array.from(
          { length: count - had.length },
          (_, j) =>
            back[j] ?? { reps: last.reps, weight: last.weight, done: false },
        );
        trimmed.current[e.exerciseId] = back.slice(extra.length);
        out[e.exerciseId] = [...had, ...extra];
      });
      return out;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes, swaps]);

  // RABYFIT Vision: gezählte Wiederholungen aus der Kamera in den Satz übernehmen
  useEffect(() => {
    const apply = (h: VisionHandoff) => {
      setSets((prev) => {
        const list = prev[h.exerciseId];
        if (!list?.[h.setIndex]) return prev;
        return {
          ...prev,
          [h.exerciseId]: list.map((x, j) =>
            j === h.setIndex
              ? { ...x, reps: h.reps, done: true, source: h.source }
              : x,
          ),
        };
      });
      const planned = day?.exercises.find((x) => x.exerciseId === h.exerciseId);
      if (planned) setRestLeft(planned.restSec);
    };
    const pending = takeVision();
    if (pending) apply(pending);
    return onVision((h) => {
      takeVision();
      apply(h);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [restLeft, setRestLeft] = useState(0);
  useEffect(() => {
    if (restLeft <= 0) return;
    const id = setTimeout(() => setRestLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [restLeft]);

  if (!day || !profile) {
    return (
      <Screen showHeaderActions={false} onBack={() => router.back()}>
        <T>{t("workout.notFound")}</T>
      </Screen>
    );
  }

  const all = Object.values(sets).flat();
  const doneCount = all.filter((s) => s.done).length;

  const update = (exId: string, i: number, patch: Partial<LoggedSet>) =>
    setSets((prev) => ({
      ...prev,
      // Selbst geänderte Wiederholungen gelten nicht mehr als reine Kamera-Zählung
      [exId]: prev[exId].map((s, j) =>
        j === i
          ? {
              ...s,
              ...patch,
              ...(patch.reps !== undefined ? { source: undefined } : {}),
            }
          : s,
      ),
    }));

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
      durationMin: Math.max(
        1,
        Math.round((Date.now() - startedAt.current) / 60000),
      ),
      exercises: day.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: sets[e.exerciseId],
      })),
    });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={[
          styles.top,
          { paddingTop: insets.top + spacing.md, backgroundColor: colors.bg },
        ]}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
          }}
        >
          <IconButton
            icon="close"
            label={t("common.cancel")}
            onPress={() => router.back()}
          />
          <View style={{ flex: 1 }}>
            <T variant="h1" numberOfLines={1}>
              {day.title[lang]}
            </T>
            <T variant="label" muted>
              {t("workout.progress", { done: doneCount, total: all.length })} ·{" "}
              {t("today.duration", { min: estimateMinutes(day) })}
              {deload
                ? ` · ${light === "1" ? t("workout.lighter") : t("today.deload")}`
                : ""}
            </T>
          </View>
        </View>
        <ProgressBar
          progress={all.length ? doneCount / all.length : 0}
          height={4}
        />
        {doneCount === 0 && baseDay && baseDay.minutes > 15 && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <T variant="label" muted>
              {t("steer.timeToday")}
            </T>
            {([15, 30, 45, 60] as SessionMinutes[])
              .filter((m) => m < baseDay.minutes)
              .concat([null as unknown as SessionMinutes])
              .map((m) => {
                const active = (minutes ?? null) === (m ?? null);
                return (
                  <Pressable
                    key={String(m)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setMinutes(m ?? null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? colors.accent
                          : colors.surface,
                      },
                    ]}
                  >
                    <T
                      variant="label"
                      style={{
                        color: active ? colors.onAccent : colors.text,
                        letterSpacing: 0,
                      }}
                    >
                      {m ? `${m}` : t("steer.full", { min: baseDay.minutes })}
                    </T>
                  </Pressable>
                );
              })}
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: spacing.xl,
          paddingBottom: 180,
          gap: spacing.xxl,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {day.exercises.map((e, idx) => {
          const ex = exerciseById(e.exerciseId);
          const timed = !!ex?.timed;
          // kg-Feld nur bei Übungen mit Zusatzgewicht
          const weighted =
            !timed &&
            !!ex?.needs.some((q) =>
              [
                "dumbbells",
                "barbell",
                "machines",
                "kettlebell",
                "medball",
              ].includes(q),
            );
          // Ablauf automatisch bei der Übung zeigen, die gerade dran ist
          const currentId = day.exercises.find((x) =>
            sets[x.exerciseId]?.some((st) => !st.done),
          )?.exerciseId;
          const showDemo = demoOpen[e.exerciseId] ?? e.exerciseId === currentId;
          return (
            <View key={e.exerciseId} style={{ gap: spacing.md }}>
              <View style={{ gap: 4 }}>
                <T variant="label" faint>
                  {t("workout.exerciseOf", {
                    n: idx + 1,
                    total: day.exercises.length,
                  })}
                </T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t("library.details")}
                  onPress={() =>
                    router.push({
                      pathname: "/exercise/[id]",
                      params: { id: e.exerciseId },
                    })
                  }
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                  }}
                >
                  <T variant="h2" style={{ flexShrink: 1 }}>
                    {ex?.name[lang]}
                  </T>
                  <Ionicons
                    name="information-circle-outline"
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>
                <T variant="small" muted>
                  {t("workout.target", {
                    sets: sets[e.exerciseId]?.length ?? e.sets,
                    reps: timed ? `${e.reps} s` : e.reps,
                  })}
                  {ex?.perSide ? ` ${t("workout.perSide")}` : ""} ·{" "}
                  {t("workout.rest")} {e.restSec} s
                </T>
                {(() => {
                  const sug = suggestNext(
                    e,
                    recentSetsFor(logs, e.exerciseId),
                    {
                      lowReadiness: light === "1",
                      steps: settings.weightSteps,
                    },
                  );
                  if (sug.reason === "first") return null;
                  const val = timed
                    ? `${sug.reps} s`
                    : weighted && sug.weight
                      ? `${fmtKg(sug.weight, lang)} kg × ${sug.reps}`
                      : `${sug.reps}×`;
                  return (
                    <T variant="small" accent>
                      {t("steer.today", { val })} ·{" "}
                      {t(`steer.reason.${sug.reason}`)}
                    </T>
                  );
                })()}
                {!sets[e.exerciseId]?.some((x) => x.done) && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      setSwapOpen(
                        swapOpen === e.exerciseId ? null : e.exerciseId,
                      )
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      alignSelf: "flex-start",
                      paddingVertical: 4,
                    }}
                  >
                    <Ionicons
                      name="swap-horizontal"
                      size={16}
                      color={colors.textMuted}
                    />
                    <T variant="label" muted>
                      {t("steer.swap")}
                    </T>
                  </Pressable>
                )}
                {swapOpen === e.exerciseId && (
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderRadius: radius.md,
                      padding: spacing.sm,
                      gap: 2,
                    }}
                  >
                    {alternativesFor(
                      e.exerciseId,
                      profile,
                      day.exercises.map((x) => x.exerciseId),
                    ).map((alt) => (
                      <Pressable
                        key={alt.id}
                        accessibilityRole="button"
                        onPress={() => {
                          const original =
                            Object.keys(swaps).find(
                              (k) => swaps[k] === e.exerciseId,
                            ) ?? e.exerciseId;
                          setSwaps((p) => ({ ...p, [original]: alt.id }));
                          setSwapOpen(null);
                        }}
                        style={{
                          paddingVertical: spacing.sm,
                          paddingHorizontal: spacing.sm,
                        }}
                      >
                        <T>{alt.name[lang]}</T>
                      </Pressable>
                    ))}
                    {alternativesFor(
                      e.exerciseId,
                      profile,
                      day.exercises.map((x) => x.exerciseId),
                    ).length === 0 && (
                      <T variant="small" muted style={{ padding: spacing.sm }}>
                        {t("steer.noAlt")}
                      </T>
                    )}
                  </View>
                )}
              </View>
              {ex && (
                <View
                  style={{
                    backgroundColor: colors.surface,
                    borderRadius: radius.lg,
                    paddingVertical: spacing.md,
                    gap: spacing.xs,
                  }}
                >
                  {showDemo && (
                    <MoveDemo
                      exerciseId={e.exerciseId}
                      color={colors[areaOfPattern(ex.pattern)]}
                      height={170}
                    />
                  )}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      setDemoOpen((p) => ({ ...p, [e.exerciseId]: !showDemo }))
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      paddingVertical: 4,
                    }}
                  >
                    <Ionicons
                      name={showDemo ? "chevron-up" : "play-circle-outline"}
                      size={18}
                      color={colors.accentText}
                    />
                    <T variant="label" accent>
                      {showDemo ? t("demo.hide") : t("demo.show")}
                    </T>
                  </Pressable>
                </View>
              )}
              {visionKindFor(e.exerciseId) &&
                settings.vision !== false &&
                sets[e.exerciseId]?.some((x) => !x.done) && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      const list = sets[e.exerciseId] ?? [];
                      const i = Math.max(
                        0,
                        list.findIndex((x) => !x.done),
                      );
                      router.push({
                        pathname: "/camera",
                        params: {
                          kind: visionKindFor(e.exerciseId)!,
                          exercise: e.exerciseId,
                          target: String(list[i]?.reps ?? e.reps),
                          set: String(i),
                          from: "workout",
                        },
                      });
                    }}
                    style={[
                      styles.vision,
                      {
                        borderColor: colors.accentText,
                        backgroundColor: colors.accentSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name="scan-outline"
                      size={18}
                      color={colors.accentText}
                    />
                    <T variant="label" accent style={{ flex: 1 }}>
                      {t("vision.withCamera")}
                    </T>
                    <T
                      variant="label"
                      style={{
                        color: colors.textMuted,
                        fontSize: 10,
                        letterSpacing: 1.4,
                      }}
                    >
                      VISION
                    </T>
                  </Pressable>
                )}
              <View style={[styles.table, { backgroundColor: colors.surface }]}>
                <View style={styles.row}>
                  <T
                    variant="label"
                    faint
                    style={[styles.colSet, { letterSpacing: 0 }]}
                  >
                    #
                  </T>
                  {weighted && (
                    <T variant="label" faint style={styles.col}>
                      {t("workout.weight")}
                    </T>
                  )}
                  <T variant="label" faint style={styles.col}>
                    {timed ? t("workout.seconds") : t("workout.reps")}
                  </T>
                  <View style={styles.colCheck} />
                </View>
                {sets[e.exerciseId]?.map((s, i) => (
                  <View
                    key={i}
                    style={[
                      styles.row,
                      styles.setRow,
                      s.done && { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <T
                      variant="numberSm"
                      style={[
                        styles.colSet,
                        {
                          color: s.done ? colors.accentText : colors.textMuted,
                        },
                      ]}
                    >
                      {i + 1}
                    </T>
                    {weighted && (
                      <NumberInput
                        value={s.weight}
                        onChange={(n) => update(e.exerciseId, i, { weight: n })}
                        label={`${t("workout.weight")} ${i + 1}`}
                      />
                    )}
                    <NumberInput
                      value={s.reps}
                      onChange={(n) => update(e.exerciseId, i, { reps: n })}
                      label={`${t("workout.reps")} ${i + 1}`}
                    />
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
                        {
                          backgroundColor: s.done
                            ? colors.accent
                            : colors.surfaceAlt,
                        },
                      ]}
                    >
                      <Ionicons
                        name="checkmark"
                        size={22}
                        color={s.done ? colors.onAccent : colors.textFaint}
                      />
                    </Pressable>
                  </View>
                ))}
                {(() => {
                  // RIR für den zuletzt abgehakten Satz (freiwillig)
                  const list = sets[e.exerciseId] ?? [];
                  const i = list.map((x) => x.done).lastIndexOf(true);
                  if (i < 0 || timed) return null;
                  return (
                    <View
                      style={{
                        paddingHorizontal: spacing.sm,
                        paddingTop: spacing.sm,
                        gap: spacing.sm,
                      }}
                    >
                      <T variant="small" muted>
                        {t("steer.rirQuestion", { n: i + 1 })}
                      </T>
                      <View style={{ flexDirection: "row", gap: spacing.sm }}>
                        {RIR_OPTIONS.map((r) => {
                          const active = list[i].rir === r;
                          return (
                            <Pressable
                              key={r}
                              accessibilityRole="button"
                              accessibilityLabel={t("steer.rirLabel", {
                                n: rirLabel(r),
                                rpe: rpeLabel(r),
                              })}
                              accessibilityState={{ selected: active }}
                              onPress={() =>
                                update(e.exerciseId, i, {
                                  rir: active ? undefined : r,
                                })
                              }
                              style={[
                                styles.rir,
                                {
                                  backgroundColor: active
                                    ? colors.accent
                                    : colors.surfaceAlt,
                                },
                              ]}
                            >
                              <T
                                variant="label"
                                style={{
                                  color: active ? colors.onAccent : colors.text,
                                  letterSpacing: 0,
                                }}
                              >
                                {rirLabel(r)}
                              </T>
                            </Pressable>
                          );
                        })}
                      </View>
                      <T variant="small" faint>
                        {t("steer.rirHint")}
                      </T>
                    </View>
                  );
                })()}
              </View>
            </View>
          );
        })}

        {/* Beweglichkeit am Ende (Alltags-Regeln) */}
        {day.cooldown.length > 0 && (
          <View style={{ gap: spacing.md }}>
            <T variant="h2">{t("workout.cooldown")}</T>
            {day.cooldown.map((c) => {
              const ex = exerciseById(c.exerciseId);
              return (
                <View
                  key={c.exerciseId}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    gap: spacing.md,
                  }}
                >
                  <T style={{ flex: 1 }}>{ex?.name[lang]}</T>
                  <T muted>
                    {ex?.timed ? `${c.reps} s` : `${c.reps}×`}
                    {ex?.perSide ? ` ${t("workout.perSide")}` : ""}
                  </T>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.bottom,
          {
            paddingBottom: insets.bottom + spacing.lg,
            backgroundColor: colors.bg,
          },
        ]}
      >
        {restLeft > 0 && (
          <Pressable
            onPress={() => setRestLeft(0)}
            accessibilityRole="button"
            style={[
              styles.rest,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <Ionicons
              name="timer-outline"
              size={18}
              color={colors.accentText}
            />
            <T variant="label" muted style={{ flex: 1 }}>
              {t("workout.rest")}
            </T>
            <T variant="numberSm" accent>
              {Math.floor(restLeft / 60)}:
              {String(restLeft % 60).padStart(2, "0")}
            </T>
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        {confirmEmpty && doneCount === 0 ? (
          <View style={{ gap: spacing.sm }}>
            <T muted>{t("workout.emptyConfirm")}</T>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Button
                title={t("workout.keepGoing")}
                variant="secondary"
                onPress={() => setConfirmEmpty(false)}
                style={{ flex: 1 }}
              />
              <Button
                title={t("workout.leaveWithoutSaving")}
                variant="ghost"
                onPress={() => router.back()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : (
          <Button
            title={t("workout.finish")}
            icon="flag"
            onPress={finish}
            variant={doneCount ? "primary" : "secondary"}
          />
        )}
      </View>
    </View>
  );
}

const fmtKg = (n: number, lang: string) =>
  lang === "de" ? String(n).replace(".", ",") : String(n);

function NumberInput({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  const { colors, lang } = useApp();
  // Eingabetext separat halten, damit "2," beim Tippen von 2,5 nicht verschwindet
  const shown = value
    ? lang === "de"
      ? String(value).replace(".", ",")
      : String(value)
    : "";
  const [text, setText] = useState(shown);
  useEffect(() => {
    if (Number(text.replace(",", ".")) !== value) setText(shown);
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
        const clean = s.replace(/[^0-9.,]/g, "");
        setText(clean);
        onChange(Number(clean.replace(",", ".")) || 0);
      }}
      style={[
        font.numberSm,
        styles.col,
        styles.input,
        { color: colors.text, backgroundColor: colors.surfaceAlt },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  top: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  table: { borderRadius: radius.lg, padding: spacing.sm, gap: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  setRow: { paddingVertical: 6, borderRadius: radius.md },
  colSet: { width: 36, textAlign: "center" },
  col: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: "center" },
  colCheck: { width: 48 },
  input: { height: 48, borderRadius: radius.sm },
  check: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  vision: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  rir: {
    flex: 1,
    height: 40,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  rest: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
