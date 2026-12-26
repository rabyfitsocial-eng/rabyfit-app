import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

import { T } from "@/components/ui";
import {
  LIVE_PHASES,
  upward,
  type LiveRep,
  type LiveState,
} from "@/lib/pose/live";
import type { VisionKind } from "@/lib/pose/rules";
import { useApp } from "@/state/AppState";
import { fonts, palettes, spacing, type Palette } from "@/theme/colors";

/** Nummerierter Live-Wert. Die Nummer steht auch an der Körperlinie im Kamerabild. */
export type LiveValue = {
  key: "a" | "b" | "c";
  deg: number;
  mark?: "ok" | "hint";
};

/** Sichtbarer Zeitraum der Kurve im laufenden Satz */
const WINDOW_MS = 15000;

const useNumber = () => {
  const { lang } = useApp();
  return (x: number, digits: number) =>
    x.toLocaleString(lang === "de" ? "de-DE" : "en-GB", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
};

/** Kurve: Höhe des Messpunkts (Schulter oder Hand), darunter Balken für das Tempo. Helle Felder sind gezählte Wiederholungen. */
function MotionChart({
  track,
  from,
  to,
  selected,
  c,
  height = 92,
  inset = spacing.lg,
}: {
  track: LiveState;
  from: number;
  to: number;
  selected?: number;
  c: Palette;
  height?: number;
  /** Seitenrand der Umgebung */
  inset?: number;
}) {
  const W = Math.min(useWindowDimensions().width, 480) - inset * 2;
  const curve = height * 0.66;
  const base = height * 0.84;
  const pts = track.samples.filter((s) => s.t >= from && s.t <= to);
  const span = Math.max(1, to - from);
  const low = Math.min(-0.25, ...track.samples.map((s) => s.h));
  const x = (t: number) => ((t - from) / span) * W;
  // Beim Schulterdrücken geht der Weg vom Start nach oben, die Kurve also auch
  const y = (h: number) => {
    const u = Math.min(0, h) / low;
    return 6 + (track.upward ? 1 - u : u) * (curve - 10);
  };
  const top = Math.max(0.5, ...track.samples.map((s) => Math.abs(s.v)));
  const line = pts
    .map((s, i) => `${i ? "L" : "M"}${x(s.t).toFixed(1)} ${y(s.h).toFixed(1)}`)
    .join("");
  const last = pts[pts.length - 1];
  const bars = (up: boolean) =>
    pts
      .filter(
        (s) =>
          (track.upward ? -s.v : s.v) > 0.03 === up && Math.abs(s.v) > 0.03,
      )
      .map(
        (s) =>
          `M${x(s.t).toFixed(1)} ${base}V${(base - ((track.upward ? -s.v : s.v) / top) * height * 0.15).toFixed(1)}`,
      )
      .join("");
  return (
    <Svg width={W} height={height} accessible={false}>
      {track.reps.map((r, i) =>
        r.to > from && r.from < to ? (
          <Rect
            key={i}
            x={x(Math.max(from, r.from))}
            y={0}
            width={Math.max(
              1,
              x(Math.min(to, r.to)) - x(Math.max(from, r.from)),
            )}
            height={height}
            fill={i === selected ? c.line : c.surface}
          />
        ) : null,
      )}
      <Line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke={c.line} strokeWidth={1} />
      <Line x1={0} x2={W} y1={base} y2={base} stroke={c.line} strokeWidth={1} />
      <Path d={bars(true)} stroke={c.accent} strokeWidth={2} />
      <Path d={bars(false)} stroke={c.textFaint} strokeWidth={2} />
      {line ? (
        <Path
          d={line}
          stroke={c.text}
          strokeWidth={2.5}
          fill="none"
          strokeLinejoin="round"
        />
      ) : null}
      {last && last.t < to - span * 0.02 ? (
        <Circle
          cx={x(last.t)}
          cy={y(last.h)}
          r={4.5}
          fill={c.accent}
          stroke={c.bg}
          strokeWidth={1.5}
        />
      ) : null}
    </Svg>
  );
}

/** Eine Zeile Wiederholungen: Nummer, tiefster Winkel und je Prüfung ein Strich. Keine Gesamtnote. */
function RepStrip({
  reps,
  target = 0,
  selected,
  onSelect,
  c,
}: {
  reps: LiveRep[];
  target?: number;
  selected?: number;
  onSelect: (i: number) => void;
  c: Palette;
}) {
  const { t } = useApp();
  // Ziel sichtbar machen, aber höchstens so viele leere Felder, dass die Zeile kurz bleibt
  const empty = Math.max(
    0,
    Math.min(target, Math.max(4, reps.length + 1)) - reps.length,
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.md }}
    >
      {reps.map((r, i) => (
        <Pressable
          key={i}
          accessibilityRole="button"
          accessibilityState={{ selected: i === selected }}
          accessibilityLabel={`${t("vision.live.rep", { n: i + 1 })}: ${r.bottom}°`}
          onPress={() => onSelect(i)}
          style={[
            styles.rep,
            { borderColor: i === selected ? c.text : c.line },
          ]}
        >
          <T variant="small" style={[styles.tiny, { color: c.textMuted }]}>
            {t("vision.live.rep", { n: i + 1 })}
          </T>
          <T variant="numberSm" style={{ color: c.text }}>
            {r.bottom}°
          </T>
          <Marks rep={r} c={c} />
        </Pressable>
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <View
          key={`leer${i}`}
          style={[styles.rep, { borderColor: c.line, opacity: 0.6 }]}
        >
          <T variant="small" style={[styles.tiny, { color: c.textFaint }]}>
            {t("vision.live.rep", { n: reps.length + i + 1 })}
          </T>
          <T variant="numberSm" style={{ color: c.textFaint }}>
            –
          </T>
        </View>
      ))}
    </ScrollView>
  );
}

const markColor = (ok: boolean | null, c: Palette, hint: string) =>
  ok === null ? c.line : ok ? c.text : hint;

function Marks({ rep, c }: { rep: LiveRep; c: Palette }) {
  return (
    <View style={{ flexDirection: "row", gap: 3 }}>
      {rep.marks.map((m) => (
        <View
          key={m.key}
          style={{
            flex: 1,
            height: 4,
            backgroundColor: markColor(m.ok, c, c.hint),
          }}
        />
      ))}
    </View>
  );
}

/** Anzeige unter dem Kamerabild. Immer dunkel, damit sie zum Bild passt. */
export function LivePanel({
  kind,
  track,
  values,
  target,
  maxHeight,
}: {
  kind: VisionKind;
  track: LiveState;
  values: LiveValue[];
  target: number;
  maxHeight: number;
}) {
  const { t } = useApp();
  const c = palettes.dark;
  const n = useNumber();
  const up = upward(kind) ? "Up" : "";
  const [picked, setPicked] = useState<number | null>(null);
  const now = track.lastT ?? 0;
  const from = Math.max(track.samples[0]?.t ?? 0, now - WINDOW_MS);
  const rep = picked !== null ? track.reps[picked] : undefined;
  return (
    <ScrollView
      style={{ flexGrow: 0, maxHeight }}
      contentContainerStyle={styles.panel}
      bounces={false}
    >
      <View
        style={{ flexDirection: "row" }}
        accessibilityLabel={t(`vision.live.phases${up}.${track.phase}`)}
      >
        {LIVE_PHASES.map((p) => {
          const on = track.phase === p;
          return (
            <View
              key={p}
              style={[
                styles.phase,
                { borderBottomColor: on ? c.accent : c.line },
              ]}
            >
              <T
                variant="label"
                style={{
                  color: on ? c.text : c.textFaint,
                  fontFamily: on ? fonts.bodyBold : fonts.bodyMedium,
                }}
              >
                {t(`vision.live.phases${up}.${p}`)}
              </T>
            </View>
          );
        })}
      </View>
      <View style={styles.row}>
        <T
          variant="small"
          style={[styles.tiny, { color: c.textMuted, flex: 1 }]}
        >
          {t(`vision.live.path.${kind}`)}
        </T>
        <T variant="small" style={[styles.tiny, { color: c.textMuted }]}>
          {t("vision.live.speed")}{" "}
          <T
            variant="label"
            style={{ color: c.text, fontFamily: fonts.bodyBold }}
          >
            {t("vision.live.approx")}{" "}
            {n(Math.abs(track.v) < 0.03 ? 0 : Math.abs(track.v), 1)} m/s
          </T>{" "}
          {t(`vision.live.moving${up}.${track.phase}`)}
        </T>
      </View>
      <MotionChart
        track={track}
        from={from}
        to={from + WINDOW_MS}
        selected={picked ?? undefined}
        c={c}
        height={76}
      />
      <RepStrip
        reps={track.reps}
        target={target}
        selected={picked ?? undefined}
        onSelect={(i) => setPicked(i === picked ? null : i)}
        c={c}
      />
      {rep ? (
        <RepNumbers kind={kind} rep={rep} c={c} />
      ) : (
        <View>
          {values.map((v, i) => (
            <View
              key={v.key}
              style={[
                styles.value,
                { borderTopColor: c.line, borderTopWidth: i ? 1 : 0 },
              ]}
            >
              <View
                style={[
                  styles.num,
                  {
                    backgroundColor: v.mark
                      ? markColor(v.mark === "ok", c, c.hint)
                      : c.accent,
                  },
                ]}
              >
                <T
                  style={{
                    color: c.bg,
                    fontFamily: fonts.bodyBold,
                    fontSize: 12,
                    lineHeight: 15,
                  }}
                >
                  {i + 1}
                </T>
              </View>
              <T
                variant="small"
                style={{ color: c.textMuted, flex: 1 }}
                numberOfLines={1}
              >
                {t(`vision.live.values.${kind}.${v.key}`)}
              </T>
              <T variant="numberSm" style={{ color: c.text }}>
                {Math.round(v.deg)}°
              </T>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function RepNumbers({
  kind,
  rep,
  c,
}: {
  kind: VisionKind;
  rep: LiveRep;
  c: Palette;
}) {
  const { t } = useApp();
  const n = useNumber();
  const s = (ms: number) => `${n(ms / 1000, 1)} s`;
  const rows: [string, string][] = [
    [t(`vision.live.bottom.${kind}`), `${rep.bottom}°`],
    [t(`vision.live.body.${kind}`), `${rep.body}°`],
    ...(upward(kind)
      ? ([
          [t("vision.live.upTime"), s(rep.downMs)],
          [t("vision.live.holdTimeUp"), s(rep.holdMs)],
          [t("vision.live.downTime"), s(rep.upMs)],
        ] as [string, string][])
      : ([
          [t("vision.live.downTime"), s(rep.downMs)],
          [t("vision.live.holdTime"), s(rep.holdMs)],
          [t("vision.live.upTime"), s(rep.upMs)],
        ] as [string, string][])),
    [
      t("vision.live.peak"),
      `${t("vision.live.approx")} ${n(rep.peakUp, 1)} m/s`,
    ],
  ];
  return (
    <View
      style={{ flexDirection: "row", flexWrap: "wrap", rowGap: spacing.sm }}
    >
      {rows.map(([label, value]) => (
        <View key={label} style={{ width: "50%", paddingRight: spacing.sm }}>
          <T variant="small" style={[styles.tiny, { color: c.textMuted }]}>
            {label}
          </T>
          <T variant="numberSm" style={{ color: c.text }}>
            {value}
          </T>
        </View>
      ))}
    </View>
  );
}

/** Nach dem Satz: ganze Kurve, Wiederholungen zum Antippen, Zahlen und einzelne Bewertungen. */
export function RepDetails({
  kind,
  track,
}: {
  kind: VisionKind;
  track: LiveState;
}) {
  const { t, colors: c } = useApp();
  const [picked, setPicked] = useState(0);
  const rep = track.reps[picked];
  const first = track.reps[0].from - 500;
  const last = track.reps[track.reps.length - 1].to + 500;
  return (
    <View style={{ gap: spacing.md }}>
      <View>
        <T variant="h2">{t("vision.live.repsTitle")}</T>
        <T variant="small" muted>
          {t("vision.live.repsHint")}
        </T>
      </View>
      <RepStrip
        reps={track.reps}
        selected={picked}
        onSelect={setPicked}
        c={c}
      />
      <MotionChart
        track={track}
        from={first}
        to={last}
        selected={picked}
        c={c}
        height={110}
        inset={spacing.xl}
      />
      <RepNumbers kind={kind} rep={rep} c={c} />
      <View>
        {rep.marks.map((m) => (
          <View
            key={m.key}
            style={[
              styles.value,
              { borderTopWidth: 1, borderTopColor: c.line },
            ]}
          >
            <View
              style={{
                width: 14,
                height: 4,
                backgroundColor: markColor(m.ok, c, c.hint),
              }}
            />
            <T variant="small" style={{ flex: 1 }}>
              {t(`vision.checks.${m.key}`)}
            </T>
            <T variant="small" muted>
              {t(
                `vision.live.legend.${m.ok === null ? "none" : m.key === "trunkChange" ? (m.ok ? "same" : "changed") : m.ok ? "ok" : "hint"}`,
              )}
            </T>
          </View>
        ))}
      </View>
      <T variant="small" faint>
        {t(
          upward(kind) ? "vision.live.estimatedHand" : "vision.live.estimated",
        )}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  phase: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 5,
    borderBottomWidth: 2,
  },
  row: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
  tiny: { fontSize: 13, lineHeight: 17 },
  rep: { minWidth: 72, borderTopWidth: 2, paddingTop: 4, gap: 2 },
  value: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 34,
  },
  num: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
