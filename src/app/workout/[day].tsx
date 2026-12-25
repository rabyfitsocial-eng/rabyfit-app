import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MoveDemo } from "@/components/MoveDemo";
import { NoPlanCard } from "@/components/NoPlanCard";
import { OpenWorkoutCard } from "@/components/OpenWorkoutCard";
import { Button, IconButton, ProgressBar, Row, Screen, Slashes, T } from "@/components/ui";
import { exerciseById } from "@/lib/exercises";
import {
  estimateMinutes,
  fitDayToMinutes,
  isDeloadWeek,
} from "@/lib/planGenerator";
import { recentSetsFor } from "@/lib/stats";
import { visionKindFor } from "@/lib/pose/rules";
import { onVision, takeVision, type VisionHandoff } from "@/lib/pose/visionBus";
import { alternativesFor, RIR_OPTIONS, rpeFromRir, suggestNext } from "@/lib/training";
import type {
  LoggedSet,
  PlanDay,
  PlannedExercise,
  Profile,
  SessionMinutes,
} from "@/lib/types";
import {
  addActive,
  doneSets,
  reflowSets,
  totalSets,
  type WorkoutDraft,
} from "@/lib/workoutDraft";
import { useApp } from "@/state/AppState";
import {
  cancelRest,
  scheduleRest,
  useRestLeft,
  useRestPermission,
} from "@/state/restSignal";
import { draftStore } from "@/state/storage";
import { font, radius, spacing } from "@/theme/colors";

/**
 * Einstieg ins Training: nimmt ein angefangenes Training wieder auf oder startet ein neues.
 * Ist noch eine andere Einheit offen, wird erst gefragt. Nichts wird still überschrieben.
 */
export default function Workout() {
  const params = useLocalSearchParams<{
    day: string;
    light?: string;
    resume?: string;
  }>();
  const { t, plan, profile } = useApp();
  const planned = plan?.days.find((d) => d.id === params.day);
  // Nur beim Öffnen entscheiden: danach gehört der Bildschirm zu genau einem Training
  const [session, setSession] = useState<{ draft: WorkoutDraft | null } | null>(
    () => {
      const open = draftStore.get();
      if (!open) return { draft: null };
      const same =
        params.resume === "1" ||
        JSON.stringify(open.day) === JSON.stringify(planned);
      if (same) return { draft: open };
      return doneSets(open) > 0 ? null : { draft: null };
    },
  );

  if (!session)
    return (
      <Screen showHeaderActions={false} onBack={() => router.back()}>
        <T>{t("open.gate")}</T>
        <OpenWorkoutCard
          onContinue={() => setSession({ draft: draftStore.get() })}
          onClosed={() => setSession({ draft: null })}
        />
      </Screen>
    );
  if (!profile || (!session.draft && !planned))
    return (
      <Screen showHeaderActions={false} onBack={() => router.back()}>
        {profile && !plan ? <NoPlanCard /> : <T>{t("workout.notFound")}</T>}
      </Screen>
    );
  return (
    <Session
      key={session.draft?.id ?? "new"}
      initial={session.draft}
      planned={session.draft?.day ?? planned!}
      light={params.light === "1"}
      profile={profile}
    />
  );
}

function Session({
  initial,
  planned: baseDay,
  light: lightParam,
  profile,
}: {
  initial: WorkoutDraft | null;
  planned: PlanDay;
  light: boolean;
  profile: Profile;
}) {
  const { t, lang, colors, plan, logs, finishWorkout, settings } = useApp();
  const insets = useSafeAreaInsets();
  const [swapOpen, setSwapOpen] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  /** Von Hand geöffnete Übung. Sonst ist die offen, die gerade dran ist. */
  const [picked, setPicked] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  const [demoOpen, setDemoOpen] = useState<Record<string, boolean>>({});
  const trimmed = useRef<Record<string, LoggedSet[]>>({});
  const lastAt = useRef(Date.now());
  const closed = useRef(false);

  const countFor = (e: PlannedExercise, deload: boolean) =>
    deload ? Math.max(2, e.sets - 1) : e.sets;
  const buildSets = (
    e: PlannedExercise,
    light: boolean,
    deload: boolean,
  ): LoggedSet[] => {
    const next = suggestNext(e, recentSetsFor(logs, e.exerciseId), {
      lowReadiness: light,
      steps: settings.weightSteps,
    });
    return Array.from({ length: countFor(e, deload) }, () => ({
      reps: next.reps,
      weight: next.weight,
      done: false,
    }));
  };

  const [d, setD] = useState<WorkoutDraft>(() => {
    if (initial) return initial;
    // Alltag „Körperlich schwer“: jede 4. Woche 1 Satz weniger
    // Leichter trainieren: Entlastungswoche oder Empfehlung aus dem Recovery-Tages-Check
    const deload = (!!plan && isDeloadWeek(plan, profile)) || lightParam;
    return {
      id: `${Date.now()}`,
      day: baseDay,
      light: lightParam,
      deload,
      minutes: null,
      swaps: {},
      sets: Object.fromEntries(
        baseDay.exercises.map((e) => [
          e.exerciseId,
          buildSets(e, lightParam, deload),
        ]),
      ),
      activeMs: 0,
      savedAt: new Date().toISOString(),
      restEndsAt: null,
    };
  });
  const live = useRef(d);
  const { light, deload, minutes, swaps, sets } = d;
  const day = dayOf(d);

  /** Jede Eingabe geht sofort in den Handyspeicher */
  const change = (fn: (p: WorkoutDraft) => WorkoutDraft) => {
    const now = Date.now();
    const activeMs = addActive(live.current.activeMs, lastAt.current, now);
    lastAt.current = now;
    store({
      ...fn(live.current),
      activeMs,
      savedAt: new Date(now).toISOString(),
    });
  };
  const store = (next: WorkoutDraft) => {
    if (closed.current) return;
    live.current = next;
    setD(next);
    draftStore.set(next).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  };
  /** Zeitwahl oder Tausch: Einheit neu zusammensetzen, eingetragene Werte bleiben */
  const reshape = (patch: Partial<WorkoutDraft>) =>
    change((p) => {
      const next = { ...p, ...patch };
      return {
        ...next,
        sets: reflowSets(
          p.sets,
          dayOf(next).exercises,
          (e) => countFor(e, next.deload),
          (e) => buildSets(e, next.light, next.deload),
          trimmed.current,
        ),
      };
    });
  const setMinutes = (m: SessionMinutes | null) => reshape({ minutes: m });

  const startRest = (sec: number) => {
    if (sec <= 0) return null;
    const endsAt = Date.now() + sec * 1000;
    scheduleRest(endsAt, {
      title: t("workout.restOver"),
      body: t("workout.restOverText"),
      channel: t("workout.rest"),
    });
    return endsAt;
  };
  const stopRest = () => {
    cancelRest();
    store({ ...live.current, restEndsAt: null });
  };
  // Am regulären Ende nicht abbrechen: Im Hintergrund soll die geplante Mitteilung noch ankommen
  const restLeft = useRestLeft(d.restEndsAt, () =>
    store({ ...live.current, restEndsAt: null }),
  );
  const restPermission = useRestPermission();

  // RABYFIT Vision: gezählte Wiederholungen aus der Kamera in den Satz übernehmen
  useEffect(() => {
    const apply = (h: VisionHandoff) => {
      if (!live.current.sets[h.exerciseId]?.[h.setIndex]) return;
      const planned = dayOf(live.current).exercises.find(
        (x) => x.exerciseId === h.exerciseId,
      );
      const restEndsAt = planned ? startRest(planned.restSec) : null;
      change((p) => ({
        ...p,
        restEndsAt,
        sets: {
          ...p.sets,
          [h.exerciseId]: p.sets[h.exerciseId].map((x, j) =>
            j === h.setIndex
              ? { ...x, reps: h.reps, done: true, source: "camera" as const }
              : x,
          ),
        },
      }));
    };
    const pending = takeVision();
    if (pending) apply(pending);
    return onVision((h) => {
      takeVision();
      apply(h);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doneCount = doneSets(d);
  const total = totalSets(d);

  const update = (exId: string, i: number, patch: Partial<LoggedSet>) =>
    change((p) => ({
      ...p,
      sets: {
        ...p.sets,
        [exId]: p.sets[exId].map((s, j) => (j === i ? { ...s, ...patch } : s)),
      },
    }));
  const toggleSet = (e: PlannedExercise, i: number) => {
    const done = !live.current.sets[e.exerciseId][i].done;
    // Haken zurückgenommen: Die Pause dazu endet auch
    if (!done) cancelRest();
    const restEndsAt = done ? startRest(e.restSec) : null;
    change((p) => ({
      ...p,
      restEndsAt,
      sets: {
        ...p.sets,
        [e.exerciseId]: p.sets[e.exerciseId].map((s, j) =>
          j === i ? { ...s, done } : s,
        ),
      },
    }));
  };

  const drop = () => {
    closed.current = true;
    cancelRest();
    draftStore.set(null).catch(() => undefined);
    router.back();
  };
  const finish = async () => {
    if (closed.current) return;
    // Ohne erledigten Satz wird nichts gespeichert (sonst zählt ein leeres Training als erledigt)
    if (doneCount === 0) {
      setConfirmEmpty(true);
      return;
    }
    closed.current = true;
    cancelRest();
    const now = Date.now();
    await finishWorkout({
      ...live.current,
      activeMs: addActive(live.current.activeMs, lastAt.current, now),
      savedAt: new Date(now).toISOString(),
    });
    router.back();
  };
  const close = () => {
    if (doneCount === 0) drop();
    else setLeaving(true);
  };

  const currentId = day.exercises.find((x) =>
    sets[x.exerciseId]?.some((st) => !st.done),
  )?.exerciseId;
  const openId =
    picked && day.exercises.some((x) => x.exerciseId === picked)
      ? picked
      : currentId;
  const openExercise = day.exercises.find((x) => x.exerciseId === openId);
  const openSets = (openId && sets[openId]) || [];
  const openSet = openSets.findIndex((x) => !x.done);
  // Beim Wechsel der Übung an ihren Anfang rollen, sonst steht man mitten in der Liste
  const shownId = useRef(openId);
  useEffect(() => {
    if (shownId.current === openId) return;
    shownId.current = openId;
    const id = setTimeout(
      () =>
        scroll.current?.scrollTo({
          y: Math.max(0, (openId ? (offsets.current[openId] ?? 0) : 0) - spacing.lg),
          animated: true,
        }),
      60,
    );
    return () => clearTimeout(id);
  }, [openId]);
  const at = currentId
    ? day.exercises.findIndex((x) => x.exerciseId === currentId)
    : day.exercises.length;
  /** Übung direkt vor der aktuellen, wenn alle ihre Sätze erledigt sind */
  const justDone = day.exercises[at - 1]?.exerciseId;
  const rirFor = (id: string, timed: boolean) => {
    // RIR für den zuletzt abgehakten Satz (freiwillig)
    const list = sets[id] ?? [];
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
                accessibilityLabel={t("steer.rirLabel", { n: r === 4 ? "4+" : r, rpe: r === 4 ? "≤ 6" : rpeFromRir(r) })}
                accessibilityState={{ selected: active }}
                onPress={() =>
                  update(id, i, {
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
                  {r === 4 ? "4+" : String(r)}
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
            onPress={close}
          />
          <View style={{ flex: 1 }}>
            <T variant="h1" numberOfLines={1}>
              {day.title[lang]}
            </T>
            <T variant="label" muted>
              {t("workout.progress", { done: doneCount, total })} ·{" "}
              {t("today.duration", { min: estimateMinutes(day) })}
              {deload
                ? ` · ${light ? t("workout.lighter") : t("today.deload")}`
                : ""}
            </T>
          </View>
        </View>
        <ProgressBar
          progress={total ? doneCount / total : 0}
          height={4}
        />
        {doneCount === 0 && baseDay.minutes > 15 && (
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
                        borderColor: active ? colors.text : colors.line,
                        backgroundColor: active ? colors.text : "transparent",
                      },
                    ]}
                  >
                    <T
                      variant="label"
                      style={{
                        color: active ? colors.bg : colors.text,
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
        ref={scroll}
        contentContainerStyle={{
          padding: spacing.xl,
          paddingBottom: 240,
          gap: spacing.lg,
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
          const list = sets[e.exerciseId] ?? [];
          const done = list.filter((x) => x.done).length;
          const showDemo = demoOpen[e.exerciseId] ?? done < list.length;
          // Nur eine Übung ist offen, alle anderen sind eine Zeile
          if (e.exerciseId !== openId)
            return (
              <View
                key={e.exerciseId}
                onLayout={(ev) => {
                  offsets.current[e.exerciseId] = ev.nativeEvent.layout.y;
                }}
              >
                <Row
                  title={ex?.name[lang] ?? ""}
                  hint={`${list.length} × ${timed ? `${e.reps} s` : e.reps}`}
                  onPress={() => setPicked(e.exerciseId)}
                >
                  <Slashes done={done} total={list.length} />
                </Row>
                {/* Frage zum letzten Satz, wenn die nächste Übung schon offen ist */}
                {e.exerciseId === justDone && rirFor(e.exerciseId, timed)}
              </View>
            );
          return (
            <View
              key={e.exerciseId}
              onLayout={(ev) => {
                offsets.current[e.exerciseId] = ev.nativeEvent.layout.y;
              }}
              style={{ gap: spacing.md }}
            >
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
                  const sug = suggestNext(e, recentSetsFor(logs, e.exerciseId), {
                    lowReadiness: light,
                    steps: settings.weightSteps,
                  });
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
              </View>
              {ex && (
                <View
                  style={{
                    gap: spacing.xs,
                  }}
                >
                  {showDemo && (
                    <MoveDemo
                      exerciseId={e.exerciseId}
                      height={210}
                      caption={false}
                    />
                  )}
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      setDemoOpen((p) => ({ ...p, [e.exerciseId]: !showDemo }))
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingVertical: spacing.sm,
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
                {done === 0 && (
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
                      paddingVertical: spacing.sm,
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
                  </View>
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
                          reshape({ swaps: { ...swaps, [original]: alt.id } });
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
              )}
              {visionKindFor(e.exerciseId) &&
                settings.vision !== false &&
                sets[e.exerciseId]?.some((x) => !x.done) && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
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
                        borderColor: colors.line,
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
                  </Pressable>
                )}
              {/* Der nächste Satz groß: ein Tipp genügt */}
              {done < list.length &&
                (() => {
                  const i = list.findIndex((x) => !x.done);
                  return (
                    <View style={{ gap: spacing.md }}>
                      <View style={styles.focus}>
                        <Text
                          maxFontSizeMultiplier={1}
                          style={[font.giant, { color: colors.text }]}
                        >
                          {list[i].reps}
                        </Text>
                        <View style={{ flex: 1, gap: 2 }}>
                          <T variant="h3">
                            {timed
                              ? t("workout.secondsLong")
                              : t("workout.repsLong")}
                          </T>
                          {weighted && list[i].weight > 0 && (
                            <T variant="h3">
                              {fmtKg(list[i].weight, lang)} kg
                            </T>
                          )}
                          <T muted style={{ marginBottom: spacing.sm }}>
                            {t("workout.setOf", {
                              n: i + 1,
                              total: list.length,
                            })}
                          </T>
                          <Slashes
                            done={list.filter((x) => x.done).length}
                            total={list.length}
                            height={24}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })()}
              <View style={styles.table}>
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
                      onChange={(n) => update(e.exerciseId, i, { reps: n, source: undefined })}
                      label={`${t("workout.reps")} ${i + 1}`}
                    />
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: s.done }}
                      hitSlop={8}
                      accessibilityLabel={`${t("workout.set")} ${i + 1}`}
                      onPress={() => toggleSet(e, i)}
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
                {rirFor(e.exerciseId, timed)}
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
            onPress={stopRest}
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
        {restLeft > 0 && restPermission.canAsk && (
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              const ok = await restPermission.ask(t("workout.rest"));
              const endsAt = live.current.restEndsAt;
              if (ok && endsAt)
                scheduleRest(endsAt, {
                  title: t("workout.restOver"),
                  body: t("workout.restOverText"),
                  channel: t("workout.rest"),
                });
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <Ionicons
              name="notifications-outline"
              size={16}
              color={colors.accentText}
            />
            <T variant="small" accent>
              {t("workout.restSignal")}
            </T>
          </Pressable>
        )}
        {saveFailed && (
          <T variant="small" style={{ color: colors.danger }}>
            {t("notice.saveFailed.text")}
          </T>
        )}
        {leaving && doneCount > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <T variant="h3">
              {discard
                ? t("open.discardConfirm", { n: doneCount })
                : t("open.leaveTitle")}
            </T>
            {discard ? (
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <Button
                  title={t("common.back")}
                  variant="secondary"
                  onPress={() => setDiscard(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={t("open.discard")}
                  variant="danger"
                  onPress={drop}
                  style={{ flex: 1 }}
                />
              </View>
            ) : (
              <>
                <Button title={t("open.later")} onPress={() => router.back()} />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <Button
                    title={t("open.save")}
                    variant="secondary"
                    onPress={finish}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title={t("open.discard")}
                    variant="ghost"
                    onPress={() => setDiscard(true)}
                    style={{ flex: 1 }}
                  />
                </View>
                <Button
                  title={t("common.back")}
                  variant="ghost"
                  onPress={() => setLeaving(false)}
                />
              </>
            )}
          </View>
        ) : confirmEmpty && doneCount === 0 ? (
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
                onPress={drop}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: spacing.xs }}>
            {/* Immer sichtbar, ohne zu rollen */}
            {openSet >= 0 && openExercise && (
              <Button
                title={t("workout.setDone")}
                onPress={() => {
                  toggleSet(openExercise, openSet);
                  // Letzter Satz: weiter mit der nächsten offenen Übung
                  if (openSets.filter((x) => !x.done).length === 1)
                    setPicked(null);
                }}
              />
            )}
            <Button
              title={t("workout.finish")}
              onPress={finish}
              variant={openSet >= 0 ? "ghost" : "primary"}
            />
          </View>
        )}
      </View>
    </View>
  );
}

/** Einheit mit der gewählten Zeit und getauschten Übungen */
function dayOf(d: WorkoutDraft): PlanDay {
  const fitted = d.minutes ? fitDayToMinutes(d.day, d.minutes) : d.day;
  return {
    ...fitted,
    exercises: fitted.exercises.map((e) =>
      d.swaps[e.exerciseId]
        ? { ...e, exerciseId: d.swaps[e.exerciseId] }
        : e,
    ),
  };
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
  focus: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  table: { gap: 2, marginHorizontal: -spacing.sm },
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
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm, borderWidth: 1 },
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
