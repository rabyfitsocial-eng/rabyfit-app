import Ionicons from "@expo/vector-icons/Ionicons";
import { useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview";

import { Button, Card, Chip, Screen, T } from "@/components/ui";
import { exerciseById } from "@/lib/exercises";
import { cameraHtml } from "@/lib/pose/cameraPage";
import {
  assessQuality,
  type Quality,
  type QualityReason,
} from "@/lib/pose/quality";
import {
  initialPushup,
  measurePushup,
  stepPushup,
  type PushupState,
} from "@/lib/pose/pushup";
import { VISION_RULES, type VisionKind } from "@/lib/pose/rules";
import {
  initialSquat,
  measure,
  stepSquat,
  type Landmark,
  type SquatState,
} from "@/lib/pose/squat";
import {
  summarizePushup,
  summarizeSquat,
  type SetSummary,
} from "@/lib/pose/summary";
import {
  initialStable,
  smoothLandmarks,
  stabilize,
  type StableQuality,
} from "@/lib/pose/filter";
import { publishVision } from "@/lib/pose/visionBus";
import { useApp } from "@/state/AppState";
import { BRAND, radius, spacing } from "@/theme/colors";

type WebViewHandle = { injectJavaScript: (js: string) => void };
// Typen von react-native-webview passen noch nicht zu React 19; zur Laufzeit ist es dieselbe Komponente.
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

const DEFAULT_EXERCISE: Record<VisionKind, string> = {
  squat: "bw_squat",
  pushup: "pushup",
};

/**
 * RABYFIT Vision: Kamera-Technik-Check (Kniebeuge, Liegestütz).
 * Bild und Video bleiben auf dem Handy, gespeichert werden nur Zahlen pro Satz.
 * Bei unsicherer Erkennung wird nur gezählt oder gar nicht ausgewertet, nie eine Bewertung vorgetäuscht.
 * Aufruf aus dem Training: /camera?kind=squat&exercise=back_squat&target=10&set=0&from=workout
 */
export default function CameraCheck() {
  const params = useLocalSearchParams<{
    kind?: VisionKind;
    exercise?: string;
    target?: string;
    set?: string;
    from?: string;
  }>();
  const { t, lang, colors, settings, setSettings, saveVisionSet } = useApp();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [kind, setKind] = useState<VisionKind>(
    params.kind === "pushup" ? "pushup" : "squat",
  );
  const exerciseId = params.exercise ?? DEFAULT_EXERCISE[kind];
  const target = Number(params.target) || 0;
  const fromWorkout = params.from === "workout";
  const voice = settings.visionVoice !== false;

  // Aus dem Training und schon einmal gesehen: direkt live starten (weniger Klicks)
  const [started, setStarted] = useState(
    fromWorkout && !!settings.visionIntroSeen && Platform.OS !== "web",
  );
  const [adjust, setAdjust] = useState(0);
  const smoothed = useRef<Landmark[] | null>(null);
  const stable = useRef<StableQuality>(initialStable());
  const [status, setStatus] = useState<"camera" | "model" | "ready" | "error">(
    "camera",
  );
  const [error, setError] = useState("");
  const [quality, setQuality] = useState<{ q: Quality; reason: QualityReason }>(
    { q: "none", reason: "noPerson" },
  );
  const [live, setLive] = useState<{
    reps: number;
    cue: string;
    main: number | null;
  }>({ reps: 0, cue: "good", main: null });
  const [summary, setSummary] = useState<SetSummary | null>(null);
  const record = useRef<{ id: string; date: string } | null>(null);
  const squat = useRef<SquatState>(initialSquat());
  const push = useRef<PushupState>(initialPushup());
  const lastSpoken = useRef(0);
  const web = useRef<WebViewHandle>(null);
  const html = useMemo(
    () =>
      cameraHtml({
        lineColor: BRAND.orange,
        pointColor: BRAND.cream,
        background: BRAND.brown,
      }),
    [],
  );

  // Direktstart aus dem Training: Kamera-Erlaubnis trotzdem prüfen
  useEffect(() => {
    if (!started || !permission || permission.granted) return;
    if (!permission.canAskAgain) {
      setStarted(false);
      return;
    }
    requestPermission().then((p) => {
      if (!p.granted) setStarted(false);
    });
  }, [started, permission, requestPermission]);

  const say = (text: string) => {
    if (!voice) return;
    Speech.stop();
    Speech.speak(text, {
      language: lang === "de" ? "de-DE" : "en-US",
      rate: 1.05,
    });
  };

  const onPose = (raw: Landmark[] | null, ts: number) => {
    const lms = raw ? smoothLandmarks(smoothed.current, raw) : null;
    smoothed.current = lms;
    const qa0 = assessQuality(kind, lms);
    stable.current = stabilize(stable.current, qa0.quality, qa0.reason);
    const qa = { quality: stable.current.shown, reason: stable.current.reason };
    setQuality({ q: qa.quality, reason: qa.reason });
    if (!lms || qa.quality === "none") {
      setLive((l) => ({ ...l, cue: "notVisible" }));
      return;
    }
    // Bei unsicherer Erkennung nur zählen, keine Hinweise
    const evaluate = qa.quality === "good";
    let reps = 0;
    let cue = "good";
    let main: number | null = null;
    if (kind === "squat") {
      const f = measure(lms);
      squat.current = stepSquat(squat.current, f, ts, undefined, evaluate);
      reps = squat.current.reps;
      cue = squat.current.cue;
      main = f.visible ? Math.round(f.knee) : null;
    } else {
      const f = measurePushup(lms);
      push.current = stepPushup(
        push.current,
        f,
        ts,
        VISION_RULES.pushup,
        evaluate,
      );
      reps = push.current.reps;
      cue = push.current.cue;
      main = f.visible ? Math.round(f.elbow) : null;
    }
    setLive({ reps, cue, main });
    // Höchstens ein Hinweis pro Wiederholung, sonst nur die Zahl ansagen
    if (reps !== lastSpoken.current) {
      const hint =
        cue !== "good" && cue !== "notVisible"
          ? `. ${t(`vision.cues.${cue}`)}`
          : "";
      const goal =
        target && reps + adjust === target
          ? `. ${t("vision.goalReached")}`
          : "";
      say(`${reps + adjust}${hint}${goal}`);
      lastSpoken.current = reps;
    }
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let m: {
      t: string;
      s?: string;
      msg?: string;
      ts?: number;
      lms?: [number, number, number][] | null;
    };
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.t === "status" && m.s) setStatus(m.s as typeof status);
    if (m.t === "error") {
      setStatus("error");
      setError(m.msg ?? "");
    }
    if (m.t === "pose")
      onPose(
        m.lms ? m.lms.map(([x, y, v]) => ({ x, y, visibility: v })) : null,
        m.ts ?? Date.now(),
      );
  };

  const resetCounters = () => {
    squat.current = initialSquat();
    push.current = initialPushup();
    lastSpoken.current = 0;
    smoothed.current = null;
    setAdjust(0);
    setLive({ reps: 0, cue: "good", main: null });
  };

  const endSet = () => {
    Speech.stop();
    const s =
      kind === "squat"
        ? summarizeSquat(squat.current.history, squat.current.reps)
        : summarizePushup(push.current.history, push.current.reps);
    setSummary(s);
    if (!settings.visionIntroSeen) setSettings({ visionIntroSeen: true });
    record.current = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
    };
    saveRecord(s, adjust);
  };

  /** Speichert die Auswertung mit der korrigierten Zahl. Jede weitere Korrektur ersetzt denselben Eintrag. */
  const saveRecord = (s: SetSummary, corrected: number) => {
    if (record.current && s.reps > 0)
      saveVisionSet({
        ...record.current,
        exerciseId,
        summary: s,
        reps: s.reps + corrected,
      });
  };

  // ---------- Einstieg ----------
  if (!started) {
    const howKeys =
      kind === "squat"
        ? ["how1", "how2", "how3", "how4"]
        : ["push1", "push2", "push3", "push4"];
    return (
      <Screen
        eyebrow="RABYFIT VISION"
        title={t("vision.title")}
        onBack={() => router.back()}
        showHeaderActions={false}
      >
        {!fromWorkout && (
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Chip
              label={t("vision.kinds.squat")}
              selected={kind === "squat"}
              onPress={() => setKind("squat")}
            />
            <Chip
              label={t("vision.kinds.pushup")}
              selected={kind === "pushup"}
              onPress={() => setKind("pushup")}
            />
          </View>
        )}
        <T muted>{t(`vision.intro.${kind}`)}</T>
        <Card style={{ gap: spacing.md }}>
          {howKeys.map((k, i) => (
            <View key={k} style={{ flexDirection: "row", gap: spacing.md }}>
              <View
                style={[styles.num, { backgroundColor: colors.fitnessSoft }]}
              >
                <T
                  variant="small"
                  style={{ color: colors.fitness, fontFamily: "Inter_700Bold" }}
                >
                  {i + 1}
                </T>
              </View>
              <T style={{ flex: 1 }}>{t(`vision.how.${k}`)}</T>
            </View>
          ))}
        </Card>
        <Card
          style={{
            flexDirection: "row",
            gap: spacing.md,
            backgroundColor: colors.recoverySoft,
          }}
        >
          <Ionicons
            name="lock-closed-outline"
            size={20}
            color={colors.recovery}
          />
          <T variant="small" style={{ flex: 1 }}>
            {t("vision.privacy")}
          </T>
        </Card>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: voice }}
          onPress={() => setSettings({ visionVoice: !voice })}
        >
          <Card
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
            }}
          >
            <Ionicons
              name={voice ? "volume-high-outline" : "volume-mute-outline"}
              size={20}
              color={colors.text}
            />
            <T style={{ flex: 1 }}>{t("vision.voice")}</T>
            <T variant="label" accent>
              {voice ? t("vision.on") : t("vision.off")}
            </T>
          </Card>
        </Pressable>
        {permission && !permission.granted && !permission.canAskAgain ? (
          <T variant="small" muted>
            {t("camera.denied")}
          </T>
        ) : null}
        {Platform.OS === "web" ? (
          <T muted>{t("camera.phoneOnly")}</T>
        ) : (
          <Button
            title={t("camera.start")}
            icon="videocam-outline"
            onPress={async () => {
              const p = permission?.granted
                ? permission
                : await requestPermission();
              if (p.granted) setStarted(true);
            }}
          />
        )}
        <T variant="small" faint>
          {t("vision.provisional")}
        </T>
      </Screen>
    );
  }

  // ---------- Auswertung nach dem Satz ----------
  if (summary) {
    return (
      <VisionSummary
        summary={summary}
        exerciseId={exerciseId}
        fromWorkout={fromWorkout}
        adjust={adjust}
        onAdjust={(d) => {
          const next = Math.max(-summary.reps, adjust + d);
          setAdjust(next);
          saveRecord(summary, next);
        }}
        onAgain={() => {
          resetCounters();
          setSummary(null);
        }}
        onDone={() => {
          if (fromWorkout && summary.reps + adjust > 0)
            publishVision({
              exerciseId,
              setIndex: Number(params.set) || 0,
              reps: summary.reps + adjust,
            });
          router.back();
        }}
      />
    );
  }

  // ---------- Live ----------
  const ampel =
    quality.q === "good"
      ? colors.success
      : quality.q === "limited"
        ? BRAND.orange
        : colors.danger;
  const cueText =
    status !== "ready"
      ? t(
          status === "error"
            ? "camera.error"
            : status === "camera"
              ? "camera.loadingCamera"
              : "camera.loadingModel",
        ) + (status === "error" ? ` ${error}` : "")
      : quality.q === "none"
        ? t(`vision.reasons.${quality.reason}`)
        : quality.q === "limited"
          ? t("vision.limited")
          : t(`vision.cues.${live.cue}`);

  return (
    <View style={{ flex: 1, backgroundColor: BRAND.brown }}>
      <WebView
        ref={web}
        source={{ html, baseUrl: "https://localhost/" }}
        originWhitelist={["*"]}
        onMessage={onMessage}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        style={{ flex: 1, backgroundColor: BRAND.brown }}
      />

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => router.back()}
          style={styles.round}
        >
          <Ionicons name="close" size={22} color={BRAND.cream} />
        </Pressable>
        <View style={[styles.pill, { flex: 1 }]}>
          <View style={styles.badge}>
            <T
              variant="label"
              style={{ color: BRAND.brown, fontSize: 9.5, letterSpacing: 1.4 }}
            >
              VISION
            </T>
          </View>
          <T
            variant="small"
            style={{ color: BRAND.cream, flexShrink: 1 }}
            numberOfLines={1}
          >
            {exerciseById(exerciseId)?.name[lang]} ·{" "}
            {t(`vision.view.${VISION_RULES[kind].view}`)}
          </T>
        </View>
        <View
          style={styles.pill}
          accessibilityLabel={t(`vision.quality.${quality.q}`)}
        >
          <View style={[styles.dot, { backgroundColor: ampel }]} />
          <T variant="small" style={{ color: BRAND.cream }}>
            {t(`vision.quality.${quality.q}`)}
          </T>
        </View>
      </View>

      <View style={[styles.counter, { top: insets.top + 64 }]}>
        <T
          style={{
            color: BRAND.cream,
            fontSize: 40,
            lineHeight: 44,
            fontFamily: "Inter_700Bold",
          }}
        >
          {live.reps + adjust}
          {target ? (
            <T style={{ color: "#B09A85", fontSize: 20 }}> / {target}</T>
          ) : null}
        </T>
        <T variant="small" style={{ color: "#D4C3AF" }}>
          {t("camera.reps")}
          {live.main !== null
            ? ` · ${t(`vision.main.${kind}`)} ${live.main}°`
            : ""}
        </T>
      </View>
      <View style={[styles.adjust, { top: insets.top + 150 }]}>
        {[-1, 1].map((d) => (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityLabel={t(d < 0 ? "vision.minus" : "vision.plus")}
            onPress={() => setAdjust((a) => Math.max(-live.reps, a + d))}
            style={styles.adjustBtn}
          >
            <Ionicons
              name={d < 0 ? "remove" : "add"}
              size={20}
              color={BRAND.cream}
            />
          </Pressable>
        ))}
      </View>
      <View style={[styles.privacy, { top: insets.top + 64 }]}>
        <T variant="small" style={{ color: "#D4C3AF", fontSize: 11 }}>
          {t("vision.privacyShort")}
        </T>
      </View>

      <View
        style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]}
      >
        <View
          style={[
            styles.cue,
            {
              borderColor:
                quality.q === "good" && live.cue === "good"
                  ? colors.success
                  : ampel,
            },
          ]}
        >
          <T variant="h3" style={{ color: BRAND.cream, textAlign: "center" }}>
            {cueText}
          </T>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
          }}
        >
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={t("vision.voice")}
            accessibilityState={{ checked: voice }}
            onPress={() => setSettings({ visionVoice: !voice })}
            style={[styles.round, styles.big]}
          >
            <Ionicons
              name={voice ? "volume-high-outline" : "volume-mute-outline"}
              size={22}
              color={BRAND.cream}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={endSet}
            style={styles.end}
          >
            <T variant="h3" style={{ color: BRAND.brown }}>
              {t("vision.endSet")}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("camera.switch")}
            onPress={() =>
              web.current?.injectJavaScript(
                "window.switchCamera && window.switchCamera(); true;",
              )
            }
            style={[styles.round, styles.big]}
          >
            <Ionicons
              name="camera-reverse-outline"
              size={22}
              color={BRAND.cream}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Technikauswertung nach dem Satz: Einzelbewertungen, kein Prozent-Score. */
export function VisionSummary({
  summary,
  exerciseId,
  onAgain,
  onDone,
  fromWorkout,
  adjust = 0,
  onAdjust,
}: {
  summary: SetSummary;
  exerciseId: string;
  onAgain: () => void;
  onDone: () => void;
  fromWorkout: boolean;
  adjust?: number;
  onAdjust?: (d: number) => void;
}) {
  const reps = summary.reps + adjust;
  const { t, lang, colors } = useApp();
  const insets = useSafeAreaInsets();
  const fmtS = (ms: number) =>
    (ms / 1000).toLocaleString(lang === "de" ? "de-DE" : "en-GB", {
      maximumFractionDigits: 1,
    });
  const maxB = Math.max(180, ...summary.bottoms);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          padding: spacing.xl,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: 170,
          gap: spacing.lg,
        }}
      >
        <View style={styles.badgeLarge}>
          <T
            variant="label"
            style={{ color: BRAND.brown, fontSize: 10.5, letterSpacing: 1.6 }}
          >
            VISION
          </T>
        </View>
        <View style={{ gap: 2 }}>
          <T variant="label" muted>
            {exerciseById(exerciseId)?.name[lang]}
          </T>
          <T variant="display">{t("vision.summaryTitle")}</T>
        </View>

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Kpi value={String(reps)} label={t("vision.kpiReps")} />
          <Kpi
            value={summary.avgBottom !== null ? `${summary.avgBottom}°` : "–"}
            label={t(`vision.kpiBottom.${summary.kind}`)}
          />
          <Kpi
            value={
              summary.avgDownMs !== null ? `${fmtS(summary.avgDownMs)} s` : "–"
            }
            label={t("vision.kpiDown")}
          />
        </View>
        {onAdjust && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <T variant="small" muted style={{ flex: 1 }}>
              {adjust
                ? t("vision.corrected", { counted: summary.reps, n: reps })
                : t("vision.correctHint")}
            </T>
            {[-1, 1].map((d) => (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={t(d < 0 ? "vision.minus" : "vision.plus")}
                onPress={() => onAdjust(d)}
                style={[styles.adjustBtn, { backgroundColor: colors.surface }]}
              >
                <Ionicons
                  name={d < 0 ? "remove" : "add"}
                  size={20}
                  color={colors.text}
                />
              </Pressable>
            ))}
          </View>
        )}
        {summary.rated < summary.reps && (
          <T variant="small" muted>
            {t("vision.ratedOf", { rated: summary.rated, reps: summary.reps })}
          </T>
        )}

        <Card style={{ paddingVertical: spacing.xs }}>
          {summary.checks.map((c, i) => {
            const fg =
              c.status === "ok"
                ? colors.recovery
                : c.status === "hint"
                  ? colors.accentText
                  : colors.textMuted;
            const bg =
              c.status === "ok"
                ? colors.recoverySoft
                : c.status === "hint"
                  ? colors.accentSoft
                  : colors.surfaceAlt;
            const label =
              c.status === "notMeasured"
                ? t(
                    c.key === "kneeTrack"
                      ? "vision.onlyFront"
                      : "vision.notMeasured",
                  )
                : c.status === "hint" && c.fromRep
                  ? t("vision.fromRep", { n: c.fromRep })
                  : t("vision.inRange", { n: c.inRange, total: c.total });
            return (
              <View
                key={c.key}
                style={[
                  styles.check,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.line },
                ]}
              >
                <T style={{ flex: 1 }}>{t(`vision.checks.${c.key}`)}</T>
                <View style={[styles.status, { backgroundColor: bg }]}>
                  <T
                    variant="small"
                    style={{ color: fg, fontFamily: "Inter_700Bold" }}
                  >
                    {label}
                  </T>
                </View>
              </View>
            );
          })}
        </Card>

        {summary.bottoms.length > 0 && (
          <Card style={{ gap: spacing.sm }}>
            <T variant="small" muted>
              {t(`vision.bottomsTitle.${summary.kind}`)}
            </T>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 6,
                height: 80,
              }}
            >
              {summary.bottoms.map((b, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    height: Math.max(8, 70 * (1 - b / maxB) + 10),
                    backgroundColor: colors.accent,
                    borderRadius: 5,
                  }}
                />
              ))}
            </View>
            <T variant="small" faint>
              {t("vision.bottomsHint")}
            </T>
          </Card>
        )}

        <View style={[styles.tip, { borderColor: colors.accentText }]}>
          <T variant="label" accent>
            {t("vision.tipTitle")}
          </T>
          <T variant="h3">{t(`vision.tips.${summary.kind}.${summary.tip}`)}</T>
        </View>
        <T variant="small" faint>
          {t("vision.disclaimer")}
        </T>
      </ScrollView>
      <View
        style={[
          styles.summaryBottom,
          {
            paddingBottom: insets.bottom + spacing.lg,
            backgroundColor: colors.bg,
          },
        ]}
      >
        <Button
          title={
            fromWorkout && reps > 0
              ? t("vision.takeOver", { n: reps })
              : t("vision.done")
          }
          onPress={onDone}
        />
        <Button title={t("vision.again")} variant="ghost" onPress={onAgain} />
      </View>
    </View>
  );
}

function Kpi({ value, label }: { value: string; label: string }) {
  const { colors } = useApp();
  return (
    <View style={[styles.kpi, { backgroundColor: colors.surface }]}>
      <T variant="number">{value}</T>
      <T variant="small" muted numberOfLines={2}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  num: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  top: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(23,13,8,0.78)",
    alignItems: "center",
    justifyContent: "center",
  },
  big: { width: 52, height: 52, borderRadius: 26 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(23,13,8,0.78)",
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 40,
  },
  badge: {
    backgroundColor: "#FF8A47",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeLarge: {
    alignSelf: "flex-start",
    backgroundColor: "#FF8A47",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  counter: {
    position: "absolute",
    left: spacing.lg,
    backgroundColor: "rgba(23,13,8,0.78)",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  adjust: {
    position: "absolute",
    left: spacing.lg,
    flexDirection: "row",
    gap: spacing.sm,
  },
  adjustBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(23,13,8,0.78)",
    alignItems: "center",
    justifyContent: "center",
  },
  privacy: {
    position: "absolute",
    right: spacing.lg,
    backgroundColor: "rgba(23,13,8,0.7)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 170,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  cue: {
    backgroundColor: "rgba(23,13,8,0.86)",
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: spacing.lg,
  },
  end: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    backgroundColor: BRAND.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  kpi: { flex: 1, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  check: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  status: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: 190,
  },
  tip: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  summaryBottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
});
