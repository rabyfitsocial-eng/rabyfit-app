import Ionicons from "@expo/vector-icons/Ionicons";
import { useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview";

type WebViewHandle = { injectJavaScript: (js: string) => void };
// Typen von react-native-webview passen noch nicht zu React 19; zur Laufzeit ist es dieselbe Komponente.
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

import { Button, Card, Screen, T } from "@/components/ui";
import { cameraHtml } from "@/lib/pose/cameraPage";
import {
  DEFAULT_SQUAT,
  initialSquat,
  measure,
  stepSquat,
  type Cue,
  type SquatState,
} from "@/lib/pose/squat";
import { useApp } from "@/state/AppState";
import { BRAND, radius, spacing } from "@/theme/colors";

/**
 * Technik-Check mit Live-Kamera (zuerst: Kniebeuge).
 * Bild und Video bleiben auf dem Handy, es wird nichts gespeichert oder hochgeladen.
 */
export default function CameraCheck() {
  const { t, colors } = useApp();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<"camera" | "model" | "ready" | "error">(
    "camera",
  );
  const [error, setError] = useState("");
  const [view, setView] = useState<{
    st: SquatState;
    knee: number;
    lean: number;
    visible: boolean;
  }>({ st: initialSquat(), knee: 180, lean: 0, visible: false });
  const stRef = useRef<SquatState>(initialSquat());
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
    if (m.t === "pose") {
      const lms = (m.lms ?? []).map(([x, y, v]) => ({ x, y, visibility: v }));
      const f = lms.length
        ? measure(lms)
        : { side: "left" as const, knee: 180, lean: 0, visible: false };
      stRef.current = stepSquat(stRef.current, f, m.ts ?? Date.now());
      setView({
        st: stRef.current,
        knee: f.knee,
        lean: f.lean,
        visible: f.visible,
      });
    }
  };

  const reset = () => {
    stRef.current = initialSquat();
    setView((v) => ({ ...v, st: stRef.current }));
  };

  if (!started) {
    return (
      <Screen
        eyebrow={t("camera.eyebrow")}
        title={t("camera.title")}
        onBack={() => router.back()}
        showHeaderActions={false}
      >
        <T muted>{t("camera.intro")}</T>
        <Card style={{ gap: spacing.md }}>
          {(["how1", "how2", "how3", "how4"] as const).map((k, i) => (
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
              <T style={{ flex: 1 }}>{t(`camera.${k}`)}</T>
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
            {t("camera.privacy")}
          </T>
        </Card>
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
          {t("camera.provisional")}
        </T>
      </Screen>
    );
  }

  const { st } = view;
  const cue: Cue = status !== "ready" ? "good" : st.cue;
  const cueColor =
    cue === "good"
      ? colors.recovery
      : cue === "notVisible"
        ? colors.textMuted
        : BRAND.orange;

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

      {/* Kopfzeile */}
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          onPress={() => router.back()}
          style={styles.round}
        >
          <Ionicons name="close" size={22} color={BRAND.cream} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("camera.switch")}
          onPress={() =>
            web.current?.injectJavaScript(
              "window.switchCamera && window.switchCamera(); true;",
            )
          }
          style={styles.round}
        >
          <Ionicons
            name="camera-reverse-outline"
            size={22}
            color={BRAND.cream}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("camera.reset")}
          onPress={reset}
          style={styles.round}
        >
          <Ionicons name="refresh" size={20} color={BRAND.cream} />
        </Pressable>
      </View>

      {/* Ergebnis */}
      <View
        style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]}
      >
        {status !== "ready" && status !== "error" && (
          <T style={{ color: BRAND.cream, textAlign: "center" }}>
            {t(
              status === "camera"
                ? "camera.loadingCamera"
                : "camera.loadingModel",
            )}
          </T>
        )}
        {status === "error" && (
          <T style={{ color: BRAND.cream, textAlign: "center" }}>
            {t("camera.error")} {error}
          </T>
        )}
        {status === "ready" && (
          <>
            <View style={[styles.cue, { borderColor: cueColor }]}>
              <T
                variant="h2"
                style={{ color: BRAND.cream, textAlign: "center" }}
              >
                {t(`camera.cues.${cue}`)}
              </T>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Stat label={t("camera.reps")} value={String(st.reps)} />
              <Stat label={t("camera.goodReps")} value={String(st.goodReps)} />
              <Stat
                label={t("camera.knee")}
                value={view.visible ? `${Math.round(view.knee)}°` : "–"}
              />
              <Stat
                label={t("camera.lean")}
                value={view.visible ? `${Math.round(view.lean)}°` : "–"}
              />
            </View>
            {st.lastRep && (
              <T
                variant="small"
                style={{
                  color: BRAND.cream,
                  opacity: 0.85,
                  textAlign: "center",
                }}
              >
                {t("camera.lastRep", {
                  knee: st.lastRep.minKnee,
                  lean: st.lastRep.maxLean,
                  target: DEFAULT_SQUAT.depthAngle,
                })}
              </T>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <T variant="numberSm" style={{ color: BRAND.cream }}>
        {value}
      </T>
      <T
        variant="small"
        style={{ color: BRAND.cream, opacity: 0.8 }}
        numberOfLines={1}
      >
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
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(36,21,14,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  cue: {
    backgroundColor: "rgba(36,21,14,0.82)",
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: spacing.lg,
  },
  stat: {
    flex: 1,
    backgroundColor: "rgba(36,21,14,0.82)",
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
});
