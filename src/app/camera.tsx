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
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  LivePanel,
  RepDetails,
  type LiveValue,
} from "@/components/LiveAnalysis";
import { PoseCamera } from "@/components/PoseCamera";
import type {
  PoseCameraHandle,
  VisionCommand,
} from "@/components/PoseCamera.types";
import { Button, Card, Chip, Screen, T } from "@/components/ui";
import { exerciseById } from "@/lib/exercises";
import {
  cameraHtml,
  type CameraPageOptions,
  type PoseFrame,
} from "@/lib/pose/cameraPage";
import { loadVisionDemo } from "@/lib/pose/demo";
import {
  chainLength,
  chooseSide,
  closeRep,
  correctAspect,
  initialLive,
  stepLive,
  type LiveState,
} from "@/lib/pose/live";
import {
  assessQuality,
  type Quality,
  type QualityReason,
} from "@/lib/pose/quality";
import {
  initialPushup,
  measurePushup,
  stepPushup,
  type PushupRep,
  type PushupState,
} from "@/lib/pose/pushup";
import { VISION_RULES, type VisionKind } from "@/lib/pose/rules";
import {
  initialSquat,
  measure,
  stepSquat,
  type Landmark,
  type SquatRep,
  type SquatState,
} from "@/lib/pose/squat";
import {
  summarizePress,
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
import {
  initialPress,
  measurePress,
  stepPress,
  type PressState,
} from "@/lib/pose/press";
import type { SpecRep } from "@/lib/pose/spec";
import { publishVision } from "@/lib/pose/visionBus";
import { legacyRep, toSetSummary } from "@/lib/vision/bridge";
import {
  calibrationFrom,
  initialEngine,
  step as stepEngine,
  type Calibration,
  type EngineState,
} from "@/lib/vision/engine";
import {
  evaluateRep,
  liveCue,
  summarize as summarizeEngine,
  type RepEvaluation,
  type UserTargets,
} from "@/lib/vision/evaluate";
import {
  activeProfiles,
  profileById,
  profileForExercise,
  type Target,
} from "@/lib/vision/profiles";
import { useApp } from "@/state/AppState";
import { BRAND, fonts, radius, spacing } from "@/theme/colors";

/** Der Kamera-Bildschirm ist immer dunkel, auch bei hellem Design */
const HINT = "#E2A33C";
const MUTED = "#C3B4A1";

/** Kalibrierung: so viele ruhige Referenzwiederholungen */
const REFERENCE_REPS = 3;

/** Zielwert lesbar: Oberschenkel relativ zur Waagerechten, Hüfte in Prozent, sonst Grad */
export function fmtTarget(x: Target, v: number, horizontal: string) {
  if (x.metric === "hipOffset") return `${Math.round(v * 100)} %`;
  if (x.metric === "thighSlope")
    return v === 0 ? horizontal : `${v > 0 ? "+" : ""}${Math.round(v)}°`;
  return `${Math.round(v)}°`;
}

const DEFAULT_EXERCISE: Record<VisionKind, string> = {
  squat: "bw_squat",
  pushup: "pushup",
  press: "db_ohp",
};

/**
 * RABYFIT Vision: Kamera-Technik-Check (Kniebeuge, Liegestütz, beim Schulterdrücken nur Messwerte).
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
  const { height } = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();
  const [kind, setKind] = useState<VisionKind>(
    params.kind && params.kind in DEFAULT_EXERCISE ? params.kind : "squat",
  );
  const exerciseId = params.exercise ?? DEFAULT_EXERCISE[kind];
  const target = Number(params.target) || 0;
  const inWorkout = params.from === "workout";
  const voice = settings.visionVoice !== false;

  // Aus dem Training und schon einmal gesehen: direkt live starten (weniger Klicks)
  const [started, setStarted] = useState(
    inWorkout && !!settings.visionIntroSeen && Platform.OS !== "web",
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
    values: LiveValue[];
    track: LiveState;
  }>({ reps: 0, cue: "good", values: [], track: initialLive(kind) });
  const [demo, setDemo] = useState<CameraPageOptions["demo"]>();
  // Das Beispiel darf nie Zahlen ins Training übernehmen
  const fromWorkout = inWorkout && !demo;
  const track = useRef<LiveState>(initialLive(kind));
  const side = useRef<"left" | "right" | undefined>(undefined);
  const marksSent = useRef("");
  const [summary, setSummary] = useState<SetSummary | null>(null);
  const record = useRef<{ id: string; date: string } | null>(null);
  const squat = useRef<SquatState>(initialSquat());
  const push = useRef<PushupState>(initialPushup());
  const press = useRef<PressState>(initialPress());

  // Personalisierter Rechenkern (Kniebeuge, Liegestütz): zählt und bewertet, die Ansicht bleibt gleich
  const personal = kind !== "press";
  const family = kind === "pushup" ? "pushup" : "squat";
  const profileId =
    settings.visionProfile?.[family] ??
    profileForExercise(exerciseId)?.id ??
    activeProfiles(family)[0].id;
  const profile = profileById(profileId) ?? activeProfiles(family)[0];
  const cal: Calibration | null =
    settings.visionCalibrations?.[profile.id] ?? null;
  const userTargets: UserTargets | undefined =
    settings.visionTargets?.[profile.id];
  const [mode, setMode] = useState<"set" | "calibrate">("set");
  const [calResult, setCalResult] = useState<Calibration | "failed" | null>(
    null,
  );
  const engine = useRef<EngineState>(initialEngine());
  const lastEval = useRef<RepEvaluation | undefined>(undefined);
  const [sideOn, setSideOn] = useState(true);
  const lastSpoken = useRef(0);
  const web = useRef<PoseCameraHandle>(null);
  const html = useMemo(
    () =>
      cameraHtml({
        lineColor: BRAND.copper,
        pointColor: BRAND.cream,
        background: BRAND.brown,
        okColor: colors.success,
        hintColor: HINT,
        kind,
        demo,
      }),
    [kind, demo, colors.success],
  );

  // Direktstart aus dem Training: Kamera-Erlaubnis trotzdem prüfen
  useEffect(() => {
    if (!started || demo || !permission || permission.granted) return;
    if (!permission.canAskAgain) {
      setStarted(false);
      return;
    }
    requestPermission().then((p) => {
      if (!p.granted) setStarted(false);
    });
  }, [started, demo, permission, requestPermission]);

  const say = (text: string) => {
    if (!voice) return;
    Speech.stop();
    Speech.speak(text, {
      language: lang === "de" ? "de-DE" : "en-US",
      rate: 1.05,
    });
  };

  const onPose = (
    raw: Landmark[] | null,
    ts: number,
    aspect: number,
    meters: [number, number],
  ) => {
    const seen = raw ? smoothLandmarks(smoothed.current, raw) : null;
    smoothed.current = seen;
    // Die Ampel prüft Bildkoordinaten (Rand, Größe), gemessen wird ohne Verzerrung durch das Bildformat
    const qa0 = assessQuality(kind, seen);
    stable.current = stabilize(stable.current, qa0.quality, qa0.reason);
    const qa = { quality: stable.current.shown, reason: stable.current.reason };
    setQuality({ q: qa.quality, reason: qa.reason });
    if (!seen || qa.quality === "none") {
      setLive((l) => ({ ...l, cue: "notVisible" }));
      return;
    }
    const lms = correctAspect(seen, aspect);
    // Bei unsicherer Erkennung nur zählen, keine Hinweise
    const evaluate = qa.quality === "good";
    let reps = 0;
    let cue = "good";
    let values: LiveValue[] = [];
    let marks: VisionCommand["marks"] = {};
    let extended = false;
    let visible = false;
    // Rechenkern: bekommt die Rohpunkte mit Zeitstempel und Bildformat (glättet selbst, prüft Blickwinkel)
    let newRep: ReturnType<typeof legacyRep> | undefined;
    if (personal && raw) {
      const before = engine.current.reps;
      engine.current = stepEngine(
        profile,
        engine.current,
        raw,
        ts,
        aspect,
        mode === "calibrate" ? null : cal,
      );
      const st = engine.current;
      if (st.viewOk !== sideOn) setSideOn(st.viewOk);
      if (st.reps > before) {
        const rec = st.history[st.history.length - 1];
        const first = st.history.find(
          (r) =>
            !r.reference &&
            r.counter === "primary" &&
            r.unreliable.length === 0,
        );
        lastEval.current = evaluateRep(
          profile,
          rec,
          mode === "calibrate" ? null : cal,
          userTargets,
          first,
        );
        newRep = legacyRep(family, rec, lastEval.current);
        if (mode === "calibrate" && st.referenceLeft === 0)
          finishCalibration(st);
      }
    }
    const ev = lastEval.current;
    const evCue = personal ? liveCue(profile, ev) : null;
    if (kind === "squat") {
      const f = measure(lms);
      squat.current = stepSquat(squat.current, f, ts, undefined, evaluate);
      reps = engine.current.reps;
      cue =
        mode === "calibrate"
          ? "calibrating"
          : !engine.current.viewOk
            ? "notSideOn"
            : (evCue ?? "good");
      visible = f.visible;
      extended =
        f.knee > squat.current.standKnee - VISION_RULES.squat.startDrop;
      if (evaluate && f.visible && ev && !ev.reference) {
        if (ev.changes.find((x) => x.key === "trunk")?.status === "changed")
          marks.trunk = "hint";
        if (ev.targets.find((x) => x.key === "depth")?.status === "inTarget")
          marks.thigh = "ok";
      }
      values = [
        { key: "a", deg: f.knee },
        { key: "b", deg: f.lean, mark: marks.trunk },
        { key: "c", deg: f.thigh, mark: marks.thigh },
      ];
      follow(f.visible, newRep);
    } else if (kind === "press") {
      // Nur zählen und messen, keine Hinweise und keine Farben
      const f = measurePress(lms);
      const before = press.current.reps;
      press.current = stepPress(press.current, lms, f, ts);
      reps = press.current.reps;
      cue = "measureOnly";
      visible = f.visible;
      const start = press.current.spec.top;
      extended = start !== null && f.elbow < -start + 15;
      values = [
        { key: "a", deg: f.elbow },
        { key: "b", deg: f.lean },
        { key: "c", deg: f.forearm },
      ];
      if (f.visible && !f.racked)
        track.current = {
          ...track.current,
          top: null,
          acc: null,
          closing: false,
          phase: "ready",
          v: 0,
        };
      follow(
        f.visible && f.racked,
        reps > before ? press.current.lastRep : undefined,
      );
    } else {
      const f = measurePushup(lms);
      push.current = stepPushup(
        push.current,
        f,
        ts,
        VISION_RULES.pushup,
        evaluate,
      );
      reps = engine.current.reps;
      cue =
        mode === "calibrate"
          ? "calibrating"
          : !engine.current.viewOk
            ? "notSideOn"
            : (evCue ?? "good");
      visible = f.visible;
      extended = f.elbow > VISION_RULES.pushup.upAngle;
      if (evaluate && f.visible && ev && !ev.reference) {
        if (
          ev.targets.find((x) => x.key === "bodyLine")?.status ===
          "outsideTarget"
        )
          marks.trunk = "hint";
        if (ev.targets.find((x) => x.key === "depth")?.status === "inTarget")
          marks.arm = "ok";
      }
      values = [
        { key: "a", deg: f.elbow, mark: marks.arm },
        { key: "b", deg: f.bodyLine, mark: marks.trunk },
      ];
      follow(f.visible, newRep);
    }
    /** Weg, Tempo und Zeiten mitschreiben */
    function follow(ok: boolean, rep?: SquatRep | PushupRep | SpecRep) {
      if (ok) {
        side.current = chooseSide(lms, side.current);
        const m = meters[side.current === "left" ? 0 : 1];
        const len = chainLength(lms, side.current, kind);
        track.current = stepLive(track.current, {
          t: ts,
          // Schulterdrücken: Hand, Abstand wächst nach oben. Sonst Schulter, Abstand wächst nach unten.
          y:
            kind === "press"
              ? -lms[side.current === "left" ? 15 : 16].y
              : lms[side.current === "left" ? 11 : 12].y,
          scale: m > 0 && len > 0 ? m / len : 0,
          extended,
        });
      }
      if (rep) track.current = closeRep(track.current, kind, rep);
    }
    const key = JSON.stringify(marks);
    if (key !== marksSent.current) {
      marksSent.current = key;
      web.current?.send({ marks });
    }
    setLive((l) => ({
      reps,
      cue,
      values: visible ? values : l.values,
      track: track.current,
    }));
    // Höchstens ein Hinweis pro Wiederholung, sonst nur die Zahl ansagen
    if (reps !== lastSpoken.current && mode === "calibrate") {
      say(t("vision2.calLive", { n: reps }));
      lastSpoken.current = reps;
    } else if (reps !== lastSpoken.current) {
      const hint = ![
        "good",
        "notVisible",
        "measureOnly",
        "notSideOn",
        "calibrating",
      ].includes(cue)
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

  const onMessage = (data: string) => {
    let m: {
      t: string;
      s?: string;
      msg?: string;
    } & Partial<PoseFrame>;
    try {
      m = JSON.parse(data);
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
        m.a ?? 0,
        m.m ?? [0, 0],
      );
  };

  const resetCounters = (nextMode: "set" | "calibrate" = "set") => {
    engine.current = initialEngine(
      nextMode === "calibrate" ? REFERENCE_REPS : 0,
    );
    lastEval.current = undefined;
    setSideOn(true);
    squat.current = initialSquat();
    push.current = initialPushup();
    press.current = initialPress();
    lastSpoken.current = 0;
    smoothed.current = null;
    track.current = initialLive(kind);
    side.current = undefined;
    marksSent.current = "";
    setAdjust(0);
    setLive({ reps: 0, cue: "good", values: [], track: track.current });
  };

  const pickKind = (k: VisionKind) => {
    setKind(k);
    // Die Messrichtung hängt an der Übung (Schulterdrücken: nach oben)
    track.current = initialLive(k);
    setLive((l) => ({ ...l, track: track.current }));
  };

  /** Kalibrierung abschließen: Referenz speichern (nur auf dem Handy), nie als „korrekt“ werten */
  function finishCalibration(st: EngineState) {
    Speech.stop();
    const c = calibrationFrom(profile, st.history);
    if (c && !demo)
      setSettings({
        visionCalibrations: {
          ...(settings.visionCalibrations ?? {}),
          [profile.id]: c,
        },
      });
    setCalResult(c ?? "failed");
  }

  const startLive = async (nextMode: "set" | "calibrate") => {
    const p = permission?.granted ? permission : await requestPermission();
    if (!p.granted) return;
    setMode(nextMode);
    resetCounters(nextMode);
    setStarted(true);
  };

  const setUserTarget = (key: string, v: number | "cal" | null) => {
    const cur = { ...(settings.visionTargets?.[profile.id] ?? {}) };
    if (v === null) delete cur[key];
    else cur[key] = v;
    setSettings({
      visionTargets: { ...(settings.visionTargets ?? {}), [profile.id]: cur },
    });
  };

  const endSet = () => {
    Speech.stop();
    if (personal && mode === "calibrate") {
      finishCalibration(engine.current);
      return;
    }
    const st = engine.current;
    const s = personal
      ? toSetSummary(
          family,
          summarizeEngine(profile, st.history, st.dropouts, cal, userTargets),
        )
      : kind === "press"
        ? summarizePress(
            press.current.spec.history,
            press.current.reps,
            track.current.reps.map((r) => r.downMs),
          )
        : summarizePushup(push.current.history, push.current.reps);
    setSummary(s);
    if (!demo && !settings.visionIntroSeen)
      setSettings({ visionIntroSeen: true });
    record.current = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
    };
    saveRecord(s, adjust);
  };

  /** Speichert die Auswertung mit der korrigierten Zahl. Jede weitere Korrektur ersetzt denselben Eintrag. */
  const saveRecord = (s: SetSummary, corrected: number) => {
    if (!demo && record.current && s.reps > 0)
      saveVisionSet({
        ...record.current,
        exerciseId,
        summary: s,
        reps: s.reps + corrected,
      });
  };

  const dateFmt = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB");

  // ---------- Ergebnis der Kalibrierung ----------
  if (calResult) {
    const close = () => {
      setCalResult(null);
      setStarted(false);
      setMode("set");
    };
    return (
      <Screen
        eyebrow="RABYFIT VISION"
        title={t("vision2.calResultTitle")}
        onBack={close}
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
        {!demo && (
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
        )}
        <Button title={t("vision.done")} variant="ghost" onPress={close} />
      </Screen>
    );
  }

  // ---------- Einstieg ----------
  if (!started) {
    const adjustable = personal
      ? profile.targets.filter((x) => x.options.length > 0)
      : [];
    const howKeys =
      kind === "squat"
        ? ["how1", "how2", "how3", "how4"]
        : kind === "press"
          ? ["press1", "press2", "press3", "press4"]
          : ["push1", "push2", "push3", "push4"];
    return (
      <Screen
        eyebrow="RABYFIT VISION"
        title={t("vision.title")}
        onBack={() => router.back()}
        showHeaderActions={false}
      >
        {!fromWorkout && (
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}
          >
            <Chip
              label={t("vision.kinds.squat")}
              selected={kind === "squat"}
              onPress={() => pickKind("squat")}
            />
            <Chip
              label={t("vision.kinds.pushup")}
              selected={kind === "pushup"}
              onPress={() => pickKind("pushup")}
            />
            <Chip
              label={t("vision.kinds.press")}
              selected={kind === "press"}
              onPress={() => pickKind("press")}
            />
          </View>
        )}
        {personal && (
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
        )}
        {personal && (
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
        )}
        {adjustable.map((x) => {
          const cur = userTargets?.[x.key];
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
              <View style={styles.num}>
                <T
                  variant="small"
                  style={{
                    color: colors.fitness,
                    fontFamily: "Archivo_700Bold",
                  }}
                >
                  {i + 1}
                </T>
              </View>
              <T style={{ flex: 1 }}>{t(`vision.how.${k}`)}</T>
            </View>
          ))}
        </Card>
        {permission && !permission.granted && !permission.canAskAgain ? (
          <T variant="small" muted>
            {t("camera.denied")}
          </T>
        ) : null}
        {Platform.OS === "web" ? (
          <>
            <T muted>{t("camera.phoneOnly")}</T>
            {loadVisionDemo && (
              <Button
                title={t("vision.demoButton")}
                icon="play-outline"
                onPress={async () => {
                  setDemo(await loadVisionDemo!(kind));
                  setMode("set");
                  resetCounters("set");
                  setStarted(true);
                }}
              />
            )}
          </>
        ) : (
          <Button
            title={t("camera.start")}
            icon="videocam-outline"
            onPress={() => startLive("set")}
          />
        )}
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
        <T variant="small" muted>
          {t("vision.privacy")}
        </T>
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
        track={live.track}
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
  const cueIsHint =
    status === "ready" &&
    quality.q === "good" &&
    !["good", "notVisible", "measureOnly", "calibrating"].includes(live.cue);
  const ampel =
    quality.q === "good"
      ? colors.success
      : quality.q === "limited"
        ? BRAND.copper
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
        ? t(
            `vision.reasons.${kind === "press" && quality.reason === "jointsHidden" ? "armHidden" : quality.reason}`,
          )
        : quality.q === "limited"
          ? t("vision.limited")
          : t(`vision.cues.${live.cue}`);

  return (
    <View style={{ flex: 1, backgroundColor: BRAND.brown }}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => router.back()}
          style={styles.round}
        >
          <Ionicons name="close" size={22} color={BRAND.cream} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T
            variant="h3"
            style={{ color: BRAND.cream, lineHeight: 20 }}
            numberOfLines={2}
          >
            {exerciseById(exerciseId)?.name[lang]}
          </T>
          <T
            variant="small"
            style={{ color: MUTED, fontSize: 13, lineHeight: 17 }}
            numberOfLines={1}
          >
            {mode === "calibrate"
              ? t("vision2.calLive", {
                  n: Math.min(REFERENCE_REPS, live.reps + 1),
                })
              : demo
                ? t("vision.demoBadge")
                : `${profile && personal ? `${profile.name[lang]} · ` : ""}${t("vision.privacyShort")}`}
          </T>
        </View>
        <View
          style={styles.quality}
          accessibilityLabel={t(`vision.quality.${quality.q}`)}
        >
          <View style={[styles.dot, { backgroundColor: ampel }]} />
          <T variant="small" style={{ color: BRAND.cream }}>
            {t(`vision.quality.${quality.q}`)}
          </T>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <PoseCamera
          ref={web}
          html={html}
          onMessage={onMessage}
          background={BRAND.brown}
        />
        <View style={styles.counter} pointerEvents="none">
          <T
            style={{
              color: BRAND.cream,
              fontFamily: fonts.display,
              fontSize: 64,
              lineHeight: 68,
              letterSpacing: -3,
            }}
          >
            {mode === "calibrate"
              ? `${live.reps}/${REFERENCE_REPS}`
              : live.reps + adjust}
            {target && mode !== "calibrate" ? (
              <T style={{ color: MUTED, fontSize: 20 }}> / {target}</T>
            ) : null}
          </T>
        </View>
        <View style={styles.adjust}>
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
        <View style={styles.cue} pointerEvents="none">
          <T
            variant="h3"
            style={{
              color: cueIsHint ? HINT : BRAND.cream,
              textAlign: "center",
            }}
          >
            {cueText}
          </T>
        </View>
      </View>

      <LivePanel
        kind={kind}
        track={live.track}
        values={live.values}
        target={target}
        maxHeight={height * 0.46}
      />

      <View
        style={[styles.controls, { paddingBottom: insets.bottom + spacing.md }]}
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
        <View style={{ flex: 1 }}>
          <Button
            title={
              mode === "calibrate" ? t("vision2.calFinish") : t("vision.endSet")
            }
            onPress={endSet}
          />
        </View>
        {!demo && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("camera.switch")}
            onPress={() => web.current?.send({ switch: true })}
            style={[styles.round, styles.big]}
          >
            <Ionicons
              name="camera-reverse-outline"
              size={22}
              color={BRAND.cream}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Technikauswertung nach dem Satz: Einzelbewertungen, kein Prozent-Score. */
export function VisionSummary({
  summary,
  track,
  exerciseId,
  onAgain,
  onDone,
  fromWorkout,
  adjust = 0,
  onAdjust,
}: {
  summary: SetSummary;
  /** Messwerte je Wiederholung. Nur zum Ansehen, werden nicht gespeichert. */
  track?: LiveState;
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
            label={t(`vision.kpiDown.${summary.kind}`)}
          />
        </View>
        {summary.tip === "measureOnly" ? (
          <T muted>{t("vision.measureOnly")}</T>
        ) : (
          <View style={[styles.tip, { borderColor: colors.accentText }]}>
            <T variant="label" accent>
              {t("vision.tipTitle")}
            </T>
            <T variant="h3">
              {t(`vision.tips.${summary.kind}.${summary.tip}`)}
            </T>
          </View>
        )}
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
        {!!summary.dropouts && (
          <T variant="small" muted>
            {t("vision2.dropouts", { n: summary.dropouts })}
          </T>
        )}
        {summary.tip !== "measureOnly" && summary.rated < summary.reps && (
          <T variant="small" muted>
            {t("vision.ratedOf", { rated: summary.rated, reps: summary.reps })}
          </T>
        )}

        {summary.checks.length > 0 && (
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
                    ? t(
                        c.key === "trunkChange"
                          ? "vision2.changedFrom"
                          : "vision.fromRep",
                        { n: c.fromRep },
                      )
                    : c.key === "trunkChange"
                      ? t("vision2.sameAsRef", { n: c.inRange, total: c.total })
                      : t("vision.inRange", { n: c.inRange, total: c.total });
              const lim = summary.limits?.[c.key];
              return (
                <View
                  key={c.key}
                  style={[
                    styles.check,
                    i > 0 && { borderTopWidth: 1, borderTopColor: colors.line },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <T>{t(`vision.checks.${c.key}`)}</T>
                    {lim && (
                      <T variant="small" muted>
                        {t(`vision2.limit.${lim.source}`, {
                          v:
                            c.key === "bodyLine"
                              ? `${Math.round(lim.value * 100)} %`
                              : c.key === "depth" && summary.kind === "squat"
                                ? lim.value === 0
                                  ? t("vision2.horizontal")
                                  : `${lim.value > 0 ? "+" : ""}${Math.round(lim.value)}°`
                                : `${Math.round(lim.value)}°`,
                        })}
                      </T>
                    )}
                    {c.key === "trunkChange" &&
                      summary.calibrated !== undefined && (
                        <T variant="small" muted>
                          {t(
                            `vision2.basisShort.${summary.calibrated ? "calibration" : "firstRep"}`,
                          )}
                        </T>
                      )}
                  </View>
                  <View style={[styles.status, { backgroundColor: bg }]}>
                    <T
                      variant="small"
                      style={{ color: fg, fontFamily: "Archivo_700Bold" }}
                    >
                      {label}
                    </T>
                  </View>
                </View>
              );
            })}
          </Card>
        )}

        {track && track.reps.length > 0 && (
          <RepDetails kind={summary.kind} track={track} />
        )}

        <T variant="small" faint>
          {summary.profileId ? `${t("vision2.disclaimer")} ` : ""}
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
      <T variant="h1" numberOfLines={1}>
        {value}
      </T>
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
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  round: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  big: { width: 48, height: 56 },
  quality: { flexDirection: "row", alignItems: "center", gap: 8 },
  badgeLarge: {
    alignSelf: "flex-start",
    backgroundColor: "#D98A55",
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  counter: {
    position: "absolute",
    top: 0,
    left: 0,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    paddingTop: spacing.xs,
    backgroundColor: "rgba(23,16,12,0.72)",
  },
  adjust: { position: "absolute", top: 76, left: spacing.lg, gap: 4 },
  adjustBtn: {
    width: 44,
    height: 44,
    backgroundColor: "rgba(23,16,12,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  cue: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(23,16,12,0.72)",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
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
