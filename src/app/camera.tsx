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
  initialStable,
  stabilize,
  type StableQuality,
} from "@/lib/pose/filter";
import { assessQuality, type QualityReason } from "@/lib/pose/quality";
import { publishVision } from "@/lib/pose/visionBus";
import {
  calibrationFrom,
  initialEngine,
  step,
  type Calibration,
  type EngineState,
} from "@/lib/vision/engine";
import {
  evaluateRep,
  liveCue,
  summarize,
  type CheckSummary,
  type UserTargets,
  type VisionSummary,
} from "@/lib/vision/evaluate";
import type { Pt } from "@/lib/vision/geometry";
import {
  activeProfiles,
  profileById,
  profileForExercise,
  type Profile,
  type Target,
} from "@/lib/vision/profiles";
import { useApp } from "@/state/AppState";
import { BRAND, radius, spacing } from "@/theme/colors";

type WebViewHandle = { injectJavaScript: (js: string) => void };
// Typen von react-native-webview passen noch nicht zu React 19; zur Laufzeit ist es dieselbe Komponente.
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

type Family = "squat" | "pushup";
const DEFAULT_EXERCISE: Record<Family, string> = {
  squat: "bw_squat",
  pushup: "pushup",
};
const REFERENCE_REPS = 3;

/** Wert eines Ziels lesbar machen */
export function fmtTarget(t: Target, v: number, horizontal: string) {
  if (t.metric === "hipOffset") return `${Math.round(v * 100)} %`;
  if (t.metric === "thighSlope")
    return v === 0 ? horizontal : `${v > 0 ? "+" : ""}${Math.round(v)}°`;
  return `${Math.round(v)}°`;
}

/**
 * RABYFIT Vision: personalisierter Bewegungs-Check (Kniebeuge, Liegestütz; Varianten als Profile).
 * - Zählen und Bewerten sind getrennt. Bei unsicherer Erkennung wird weder gezählt noch korrigiert.
 * - Kalibrierung: Startposition + 3 Referenzwiederholungen (werden nie als „korrekt“ bewertet).
 * - Ziele individuell einstellbar. Alle Grenzwerte vorläufig (siehe lib/vision/ruleBook.ts).
 * Bild und Video bleiben auf dem Handy, gespeichert werden nur Zahlen pro Satz.
 * Aufruf aus dem Training: /camera?kind=squat&exercise=back_squat&target=10&set=0&from=workout
 */
export default function CameraCheck() {
  const params = useLocalSearchParams<{
    kind?: Family;
    exercise?: string;
    target?: string;
    set?: string;
    from?: string;
  }>();
  const { t, lang, colors, settings, setSettings, saveVisionSet } = useApp();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [family, setFamily] = useState<Family>(
    params.kind === "pushup" ? "pushup" : "squat",
  );
  const exerciseId = params.exercise ?? DEFAULT_EXERCISE[family];
  const target = Number(params.target) || 0;
  const fromWorkout = params.from === "workout";
  const voice = settings.visionVoice !== false;

  // Profil: eigene Wahl je Familie, sonst Voreinstellung der Übung, sonst erstes aktives
  const profileId =
    settings.visionProfile?.[family] ??
    profileForExercise(exerciseId)?.id ??
    activeProfiles(family)[0].id;
  const profile = profileById(profileId) ?? activeProfiles(family)[0];
  const cal: Calibration | null =
    settings.visionCalibrations?.[profile.id] ?? null;
  const user: UserTargets | undefined = settings.visionTargets?.[profile.id];

  const [mode, setMode] = useState<"set" | "calibrate">("set");
  // Aus dem Training und schon einmal gesehen: direkt live starten (weniger Klicks)
  const [started, setStarted] = useState(
    fromWorkout && !!settings.visionIntroSeen && Platform.OS !== "web",
  );
  const [adjust, setAdjust] = useState(0);
  const stable = useRef<StableQuality>(initialStable());
  const [status, setStatus] = useState<"camera" | "model" | "ready" | "error">(
    "camera",
  );
  const [error, setError] = useState("");
  const [live, setLive] = useState<{
    reps: number;
    quality: "good" | "limited" | "none";
    reason: QualityReason | "notSideOn";
    cue: string | null;
    main: number | null;
    refLeft: number;
  }>({
    reps: 0,
    quality: "none",
    reason: "noPerson",
    cue: null,
    main: null,
    refLeft: 0,
  });
  const [summary, setSummary] = useState<VisionSummary | null>(null);
  const [calResult, setCalResult] = useState<Calibration | "failed" | null>(
    null,
  );
  const engine = useRef<EngineState>(initialEngine());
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

  const onPose = (lms: Pt[] | null, ts: number, aspect: number) => {
    const p = profile;
    const st = step(
      p,
      engine.current,
      lms,
      ts,
      aspect,
      mode === "calibrate" ? null : cal,
    );
    const prevReps = engine.current.reps;
    engine.current = st;

    // Angezeigte Ampel: ruhig (wechselt erst nach mehreren Bildern)
    stable.current = stabilize(stable.current, st.quality, "ok");
    const q = stable.current.shown;
    let reason: QualityReason | "notSideOn" = "ok";
    if (q === "none")
      reason = lms ? assessQuality(family, lms).reason : "noPerson";
    if (reason === "ok" && q === "none") reason = "jointsHidden";
    if (q !== "none" && !st.viewOk) reason = "notSideOn";

    let cue = live.cue;
    if (st.reps !== prevReps) {
      const rep = st.history[st.history.length - 1];
      const first = st.history.find(
        (r) => !r.reference && r.unreliable.length === 0,
      );
      cue = liveCue(p, evaluateRep(p, rep, cal, user, first));
      if (mode === "calibrate") {
        say(`${t("vision2.calLive", { n: st.reps })}`);
        if (st.referenceLeft === 0) finishCalibration(st);
      } else if (st.reps !== lastSpoken.current) {
        const n = st.reps + adjust;
        const hint = cue ? `. ${t(`vision2.cues.${cue}`)}` : "";
        const goal =
          target && n === target ? `. ${t("vision.goalReached")}` : "";
        say(`${n}${hint}${goal}`);
        lastSpoken.current = st.reps;
      }
    }
    const mainVal = st.values[p.counter.metric];
    setLive({
      reps: st.reps,
      quality: q,
      reason,
      cue,
      main: mainVal !== undefined ? Math.round(mainVal) : null,
      refLeft: st.referenceLeft,
    });
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let m: {
      t: string;
      s?: string;
      msg?: string;
      ts?: number;
      w?: number;
      h?: number;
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
    if (m.t === "pose") {
      // Seitenverhältnis des Kamerabilds (Breite/Höhe); ohne Angabe Hochformat 3:4 annehmen
      const aspect = m.w && m.h ? m.w / m.h : 3 / 4;
      onPose(
        m.lms ? m.lms.map(([x, y, v]) => ({ x, y, visibility: v })) : null,
        m.ts ?? Date.now(),
        aspect,
      );
    }
  };

  const resetCounters = (nextMode: "set" | "calibrate" = "set") => {
    engine.current = initialEngine(
      nextMode === "calibrate" ? REFERENCE_REPS : 0,
    );
    stable.current = initialStable();
    lastSpoken.current = 0;
    setAdjust(0);
    setLive({
      reps: 0,
      quality: "none",
      reason: "noPerson",
      cue: null,
      main: null,
      refLeft: nextMode === "calibrate" ? REFERENCE_REPS : 0,
    });
  };

  const finishCalibration = (st: EngineState) => {
    Speech.stop();
    const c = calibrationFrom(profile, st.history);
    if (c)
      setSettings({
        visionCalibrations: {
          ...(settings.visionCalibrations ?? {}),
          [profile.id]: c,
        },
      });
    setCalResult(c ?? "failed");
  };

  const startLive = async (nextMode: "set" | "calibrate") => {
    const p = permission?.granted ? permission : await requestPermission();
    if (!p.granted) return;
    setMode(nextMode);
    resetCounters(nextMode);
    setStarted(true);
  };

  const endSet = () => {
    Speech.stop();
    if (mode === "calibrate") {
      finishCalibration(engine.current);
      return;
    }
    const st = engine.current;
    const s = summarize(profile, st.history, st.dropouts, cal, user);
    setSummary(s);
    if (!settings.visionIntroSeen) setSettings({ visionIntroSeen: true });
    if (s.reps > 0)
      saveVisionSet({
        id: `${Date.now()}`,
        date: new Date().toISOString(),
        exerciseId,
        summary: s,
      });
  };

  const setUserTarget = (key: string, v: number | "cal" | null) => {
    const cur = { ...(settings.visionTargets?.[profile.id] ?? {}) };
    if (v === null) delete cur[key];
    else cur[key] = v;
    setSettings({
      visionTargets: { ...(settings.visionTargets ?? {}), [profile.id]: cur },
    });
  };

  const dateFmt = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB");

  // ---------- Ergebnis der Kalibrierung ----------
  if (calResult) {
    return (
      <Screen
        eyebrow="RABYFIT VISION"
        title={t("vision2.calResultTitle")}
        onBack={() => {
          setCalResult(null);
          setStarted(false);
        }}
        showHeaderActions={false}
      >
        <Card style={{ gap: spacing.sm }}>
          <T>
            {calResult === "failed"
              ? t("vision2.calFailed")
              : t("vision2.calResultText", {
                  top: Math.round(calResult.top),
                  bottom: Math.round(calResult.bottom),
                  rom: Math.round(calResult.rom),
                })}
          </T>
          <T variant="small" muted>
            {t("vision2.calExplain")}
          </T>
        </Card>
        <Button
          title={
            calResult === "failed" ? t("vision2.calAgain") : t("camera.start")
          }
          icon="videocam-outline"
          onPress={() => {
            setCalResult(null);
            startLive(calResult === "failed" ? "calibrate" : "set");
          }}
        />
        <Button
          title={t("vision.done")}
          variant="ghost"
          onPress={() => {
            setCalResult(null);
            setStarted(false);
          }}
        />
      </Screen>
    );
  }

  // ---------- Einstieg ----------
  if (!started) {
    const howKeys =
      family === "squat"
        ? ["how1", "how2", "how3", "how4"]
        : ["push1", "push2", "push3", "push4"];
    const adjustable = profile.targets.filter((x) => x.options.length > 0);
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
              selected={family === "squat"}
              onPress={() => setFamily("squat")}
            />
            <Chip
              label={t("vision.kinds.pushup")}
              selected={family === "pushup"}
              onPress={() => setFamily("pushup")}
            />
          </View>
        )}
        <T muted>{t(`vision.intro.${family}`)}</T>

        <View style={{ gap: spacing.sm }}>
          <T variant="label" muted>
            {t("vision2.variant")}
          </T>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
          >
            {activeProfiles(family).map((p) => (
              <Chip
                key={p.id}
                label={p.name[lang]}
                selected={p.id === profile.id}
                onPress={() =>
                  setSettings({
                    visionProfile: {
                      ...(settings.visionProfile ?? {}),
                      [family]: p.id,
                    },
                  })
                }
              />
            ))}
          </ScrollView>
        </View>

        <Card style={{ gap: spacing.sm }}>
          <T variant="h3">{t("vision2.calTitle")}</T>
          <T variant="small" muted>
            {cal
              ? t("vision2.calDone", {
                  date: dateFmt(cal.date),
                  top: Math.round(cal.top),
                  rom: Math.round(cal.rom),
                })
              : t("vision2.calNone")}
          </T>
          <T variant="small" faint>
            {t("vision2.calExplain")}
          </T>
          {Platform.OS !== "web" && (
            <Button
              title={cal ? t("vision2.calAgain") : t("vision2.calStart")}
              variant="ghost"
              onPress={() => startLive("calibrate")}
            />
          )}
        </Card>

        {adjustable.map((x) => {
          const cur = user?.[x.key];
          return (
            <View key={x.key} style={{ gap: spacing.sm }}>
              <T variant="label" muted>
                {t("vision2.targetTitle")} · {t(`vision2.checks.${x.key}`)}
              </T>
              <T variant="small" faint>
                {t(`vision2.targetHint.${x.metric}`)}
              </T>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.sm }}
              >
                {x.options.map((o) => (
                  <Chip
                    key={o}
                    label={`${fmtTarget(x, o, t("vision2.horizontal"))}${o === x.pilot ? ` · ${t("vision2.pilot")}` : ""}`}
                    selected={cur === o || (cur === undefined && o === x.pilot)}
                    onPress={() =>
                      setUserTarget(x.key, o === x.pilot ? null : o)
                    }
                  />
                ))}
                {x.fromCalibration && cal?.reference[x.metric] && (
                  <Chip
                    label={t("vision2.fromCal")}
                    selected={cur === "cal"}
                    onPress={() => setUserTarget(x.key, "cal")}
                  />
                )}
              </ScrollView>
            </View>
          );
        })}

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
            onPress={() => startLive("set")}
          />
        )}
        <T variant="small" faint>
          {t("vision2.disclaimer")}
        </T>
      </Screen>
    );
  }

  // ---------- Auswertung nach dem Satz ----------
  if (summary) {
    return (
      <VisionSummaryView
        summary={summary}
        profile={profile}
        exerciseId={exerciseId}
        fromWorkout={fromWorkout}
        adjust={adjust}
        onAdjust={(d) => setAdjust((a) => Math.max(-summary.reps, a + d))}
        onAgain={() => {
          resetCounters();
          setSummary(null);
        }}
        onDone={() => {
          const n = summary.reps - summary.referenceReps + adjust;
          if (fromWorkout && n > 0)
            publishVision({
              exerciseId,
              setIndex: Number(params.set) || 0,
              reps: n,
              source: "camera",
            });
          router.back();
        }}
      />
    );
  }

  // ---------- Live ----------
  const ampel =
    live.quality === "good"
      ? colors.success
      : live.quality === "limited"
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
      : live.quality === "none"
        ? live.reason === "ok" || live.reason === "notSideOn"
          ? t("vision2.lost")
          : t(`vision.reasons.${live.reason}`)
        : live.reason === "notSideOn"
          ? t("vision2.countOnly")
          : mode === "calibrate"
            ? t("vision2.calLive", {
                n: Math.min(REFERENCE_REPS, live.reps + 1),
              })
            : live.cue
              ? t(`vision2.cues.${live.cue}`)
              : t("vision2.counting");
  const shownReps = mode === "calibrate" ? live.reps : live.reps + adjust;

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
          onPress={() => (fromWorkout ? router.back() : setStarted(false))}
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
            {profile.name[lang]}
            {mode === "calibrate" ? ` · ${t("vision2.calTitle")}` : ""}
          </T>
        </View>
        <View
          style={styles.pill}
          accessibilityLabel={t(`vision.quality.${live.quality}`)}
        >
          <View style={[styles.dot, { backgroundColor: ampel }]} />
          <T variant="small" style={{ color: BRAND.cream }}>
            {t(`vision.quality.${live.quality}`)}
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
          {mode === "calibrate"
            ? `${Math.min(shownReps, REFERENCE_REPS)}`
            : shownReps}
          {mode === "calibrate" ? (
            <T style={{ color: "#B09A85", fontSize: 20 }}>
              {" "}
              / {REFERENCE_REPS}
            </T>
          ) : target ? (
            <T style={{ color: "#B09A85", fontSize: 20 }}> / {target}</T>
          ) : null}
        </T>
        <T variant="small" style={{ color: "#D4C3AF" }}>
          {t("camera.reps")}
          {live.main !== null
            ? ` · ${t(`vision.main.${family}`)} ${live.main}°`
            : ""}
        </T>
      </View>
      {mode === "set" && (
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
      )}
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
                live.quality === "good" && !live.cue ? colors.success : ampel,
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

/** Auswertung nach dem Satz: Ziel erreicht / Veränderung zur Referenz / nicht messbar. Kein Score, keine Diagnose. */
export function VisionSummaryView({
  summary,
  profile,
  exerciseId,
  onAgain,
  onDone,
  fromWorkout,
  adjust = 0,
  onAdjust,
}: {
  summary: VisionSummary;
  profile: Profile;
  exerciseId: string;
  onAgain: () => void;
  onDone: () => void;
  fromWorkout: boolean;
  adjust?: number;
  onAdjust?: (d: number) => void;
}) {
  const counted = summary.reps - summary.referenceReps;
  const reps = counted + adjust;
  const { t, lang, colors } = useApp();
  const insets = useSafeAreaInsets();
  const fmtS = (ms: number | null) =>
    ms === null
      ? "–"
      : (ms / 1000).toLocaleString(lang === "de" ? "de-DE" : "en-GB", {
          maximumFractionDigits: 1,
        });
  const avgTurn = summary.turns.length
    ? Math.round(
        summary.turns.reduce((a, b) => a + b, 0) / summary.turns.length,
      )
    : null;
  const maxB = Math.max(180, ...summary.turns);
  const label = (c: CheckSummary) => {
    if (c.measured === 0) return t("vision2.notMeasured");
    if (c.kind === "target")
      return t("vision2.checkTarget", { ok: c.ok, n: c.measured });
    if (c.ok < c.measured && c.firstOff)
      return t("vision2.changedFrom", { n: c.firstOff });
    return t("vision2.checkChange", { ok: c.ok, n: c.measured });
  };
  const sub = (c: CheckSummary) => {
    if (c.kind === "change")
      return t(
        `vision2.basis.${summary.calibrated ? "calibration" : "firstRep"}`,
      );
    const tg = profile.targets.find((x) => x.key === c.key);
    if (!tg || c.limit === undefined) return "";
    const op = tg.op === "atMost" ? "≤" : "≥";
    const v =
      tg.use === "maxAbs"
        ? `± ${fmtTarget(tg, c.limit, t("vision2.horizontal"))}`
        : `${op} ${fmtTarget(tg, c.limit, t("vision2.horizontal"))}`;
    return t(`vision2.limit.${c.source ?? "pilot"}`, { v });
  };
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
            {exerciseById(exerciseId)?.name[lang]} · {profile.name[lang]}
          </T>
          <T variant="display">{t("vision.summaryTitle")}</T>
        </View>

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Kpi value={String(reps)} label={t("vision.kpiReps")} />
          <Kpi
            value={avgTurn !== null ? `${avgTurn}°` : "–"}
            label={t(
              `vision.kpiBottom.${profile.family === "pushup" ? "pushup" : "squat"}`,
            )}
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
                ? t("vision.corrected", { counted, n: reps })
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
        {summary.dropouts > 0 && (
          <T variant="small" muted>
            {t("vision2.dropouts", { n: summary.dropouts })}
          </T>
        )}

        <Card style={{ paddingVertical: spacing.xs }}>
          {summary.checks.map((c, i) => {
            const offTarget = c.measured > 0 && c.ok < c.measured;
            const fg =
              c.measured === 0
                ? colors.textMuted
                : offTarget
                  ? colors.accentText
                  : colors.recovery;
            const bg =
              c.measured === 0
                ? colors.surfaceAlt
                : offTarget
                  ? colors.accentSoft
                  : colors.recoverySoft;
            return (
              <View
                key={c.key}
                style={[
                  styles.check,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.line },
                ]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T>{t(`vision2.checks.${c.key}`)}</T>
                  <T variant="small" faint>
                    {sub(c)}
                  </T>
                </View>
                <View style={[styles.status, { backgroundColor: bg }]}>
                  <T
                    variant="small"
                    style={{ color: fg, fontFamily: "Inter_700Bold" }}
                  >
                    {label(c)}
                  </T>
                </View>
              </View>
            );
          })}
        </Card>

        <T variant="small" muted>
          {t("vision2.tempo", {
            down: fmtS(summary.avgDownMs),
            up: fmtS(summary.avgUpMs),
          })}
        </T>

        {summary.turns.length > 0 && (
          <Card style={{ gap: spacing.sm }}>
            <T variant="small" muted>
              {t("vision2.turnsTitle")}
            </T>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 6,
                height: 80,
              }}
            >
              {summary.turns.map((b, i) => (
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
              {t("vision2.turnsHint")}
            </T>
          </Card>
        )}
        <T variant="small" faint>
          {t("vision2.disclaimer")}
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
