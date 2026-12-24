import { useMemo, useState } from "react";
import { View } from "react-native";

import { AreaBars } from "@/components/AreaBars";
import { FEATURES } from "@/config/features";
import {
  AreaChart,
  Card,
  Chip,
  Divider,
  Metric,
  ProgressBar,
  Screen,
  Section,
  T,
} from "@/components/ui";
import { MUSCLE_GROUPS } from "@/lib/muscles";
import { loadTrend, setsPerMuscleSplit, weekStart } from "@/lib/training";
import { AREAS } from "@/lib/areas";
import { exerciseById } from "@/lib/exercises";
import { summarize, type Period } from "@/lib/progress";
import { personalRecords } from "@/lib/stats";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

export default function Progress() {
  const { t, lang, weights, logs, plan, checkins, colors } = useApp();
  const volume = useMemo(() => {
    const ws = weekStart();
    return Object.entries(
      setsPerMuscleSplit(logs, ws, new Date(ws.getTime() + 7 * 86400000)),
    ).sort(
      (a, b) => b[1].direct + b[1].indirect - (a[1].direct + a[1].indirect),
    );
  }, [logs]);
  const load = useMemo(() => loadTrend(logs), [logs]);
  const [period, setPeriod] = useState<Period>("week");
  const sum = useMemo(
    () => summarize(logs, checkins, period),
    [logs, checkins, period],
  );
  const prs = personalRecords(logs);
  const last = weights[weights.length - 1];
  const first = weights[0];
  const diff = last && first ? last.kg - first.kg : 0;
  const locale = lang === "de" ? "de-DE" : "en-GB";
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
    });
  const fmt = (n: number, d = 1) =>
    n.toLocaleString(locale, {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });

  const now = new Date();
  const labels = sum.buckets.map((b) => {
    if (period === "week")
      return b.start
        .toLocaleDateString(locale, { weekday: "short" })
        .replace(".", "")
        .slice(0, 2);
    if (period === "month") return `${b.start.getDate()}.`;
    return b.start.toLocaleDateString(locale, { month: "narrow" });
  });
  const highlight =
    period === "week"
      ? (now.getDay() + 6) % 7
      : period === "month"
        ? sum.buckets.findIndex((b, i) => {
            const next = sum.buckets[i + 1]?.start ?? sum.end;
            return now >= b.start && now < next;
          })
        : now.getMonth();
  const totalSets = AREAS.reduce((a, k) => a + sum.sets[k], 0);
  const delta = sum.workouts - sum.previousWorkouts;

  return (
    <Screen title={t("progress.title")}>
      {FEATURES.nutrition && (
        <Card style={{ gap: spacing.md }}>
          <T variant="label" muted>
            {t("progress.bodyweight")}
          </T>
          {last ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "baseline",
                  gap: spacing.sm,
                }}
              >
                <T variant="hero">{fmt(last.kg)}</T>
                <T muted>kg</T>
                <View style={{ flex: 1 }} />
                {weights.length > 1 && (
                  <T variant="numberSm" accent>
                    {diff > 0 ? "+" : ""}
                    {fmt(diff)}
                  </T>
                )}
              </View>
              {weights.length > 1 ? (
                <AreaChart values={weights.slice(-30).map((w) => w.kg)} />
              ) : (
                <T variant="small" muted>
                  {t("progress.noWeight")}
                </T>
              )}
            </>
          ) : (
            <T muted>{t("progress.noWeight")}</T>
          )}
        </Card>
      )}

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {(["week", "month", "year"] as Period[]).map((p) => (
          <Chip
            key={p}
            label={t(`progress.period.${p}`)}
            selected={period === p}
            onPress={() => setPeriod(p)}
          />
        ))}
      </View>

      <Card style={{ gap: spacing.lg }}>
        <View
          style={{
            flexDirection: "row",
            gap: spacing.lg,
            alignItems: "center",
          }}
        >
          <Metric label={t("progress.workouts")} value={String(sum.workouts)} />
          <Divider vertical />
          <Metric label={t("progress.minutes")} value={String(sum.minutes)} />
          <Divider vertical />
          <Metric
            label={t("progress.activeDays")}
            value={String(sum.activeDays)}
          />
        </View>
        <T variant="small" muted>
          {sum.workouts === 0 && sum.previousWorkouts === 0
            ? t(`progress.compare.none.${period}`)
            : delta > 0
              ? t(`progress.compare.more.${period}`, { n: delta })
              : delta < 0
                ? t(`progress.compare.less.${period}`, { n: -delta })
                : t(`progress.compare.same.${period}`)}
        </T>
      </Card>

      <Section title={t("progress.areasTitle")}>
        <Card style={{ gap: spacing.lg }}>
          <AreaBars
            buckets={sum.buckets}
            labels={labels}
            highlight={highlight >= 0 ? highlight : undefined}
          />
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            {AREAS.map((a) => (
              <View key={a} style={{ flex: 1, gap: 4 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: colors[a],
                    }}
                  />
                  <T variant="label" muted numberOfLines={1}>
                    {t(`progress.area.${a}`)}
                  </T>
                </View>
                <T variant="numberSm">{sum.sets[a]}</T>
                <T variant="small" faint>
                  {totalSets
                    ? `${Math.round((sum.sets[a] / totalSets) * 100)} %`
                    : "–"}
                </T>
              </View>
            ))}
          </View>
          <T variant="small" faint>
            {t("progress.areasHint")}
          </T>
        </Card>
      </Section>

      <Card
        style={{ flexDirection: "row", gap: spacing.lg, alignItems: "center" }}
      >
        <Metric
          label={t("progress.volume")}
          value={
            sum.volumeKg >= 1000
              ? fmt(sum.volumeKg / 1000)
              : String(Math.round(sum.volumeKg))
          }
          unit={sum.volumeKg >= 1000 ? "t" : "kg"}
        />
        <Divider vertical />
        <Metric
          label={t("progress.avgReadiness")}
          value={sum.avgReadiness === null ? "–" : String(sum.avgReadiness)}
          unit={
            sum.checkIns
              ? t("progress.checkIns", { n: sum.checkIns })
              : undefined
          }
        />
      </Card>

      {/* Trainingssteuerung: Sätze je Muskel und Belastung */}
      <Section title={t("steer.volumeTitle")}>
        <Card style={{ gap: spacing.md }}>
          {volume.length === 0 ? (
            <T variant="small" muted>
              {t("steer.volumeEmpty")}
            </T>
          ) : (
            volume.map(([m, n]) => {
              const maxV = Math.max(
                10,
                ...volume.map(([, v]) => v.direct + v.indirect),
              );
              return (
                <View key={m} style={{ gap: 4 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <T variant="small">
                      {MUSCLE_GROUPS.find((g) => g.id === m)?.name[lang] ?? m}
                    </T>
                    <T variant="small" muted>
                      {n.direct} {t("steer.direct")} · {n.indirect}{" "}
                      {t("steer.indirect")}
                    </T>
                  </View>
                  <ProgressBar progress={n.direct / maxV} height={4} />
                  {n.indirect > 0 && (
                    <ProgressBar progress={n.indirect / maxV} height={2} />
                  )}
                </View>
              );
            })
          )}
          <T variant="small" faint>
            {t("steer.volumeHint")}
          </T>
          <Divider />
          <T variant="h3">{t("steer.loadTitle")}</T>
          <T variant="small" muted>
            {t("steer.loadText", { now: load.thisWeek, avg: load.avg })}
          </T>
          {load.jump && (
            <T variant="small" accent>
              {t("steer.loadJump")}
            </T>
          )}
        </Card>
      </Section>

      <Section title={t("progress.prs")}>
        {prs.length === 0 ? (
          <T muted>{t("progress.noPrs")}</T>
        ) : (
          <Card style={{ gap: 0, paddingVertical: spacing.sm }}>
            {prs.map((pr, i) => (
              <View key={pr.exerciseId}>
                {i > 0 && <Divider />}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: spacing.md,
                  }}
                >
                  <T variant="h3" style={{ flex: 1 }}>
                    {exerciseById(pr.exerciseId)?.name[lang]}
                  </T>
                  <T variant="numberSm" accent>
                    {pr.weight > 0
                      ? `${pr.weight} kg × ${pr.reps}`
                      : exerciseById(pr.exerciseId)?.timed
                        ? `${pr.reps} s`
                        : `${pr.reps} ${t("workout.reps")}`}
                  </T>
                </View>
              </View>
            ))}
          </Card>
        )}
      </Section>

      {logs.length > 0 && (
        <Section title={t("progress.history")}>
          <Card style={{ gap: 0, paddingVertical: spacing.sm }}>
            {logs.slice(0, 10).map((l, i) => (
              <View key={l.id}>
                {i > 0 && <Divider />}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: spacing.md,
                    gap: spacing.md,
                  }}
                >
                  <T variant="label" muted style={{ width: 56 }}>
                    {fmtDate(l.date)}
                  </T>
                  <T variant="h3" style={{ flex: 1 }}>
                    {plan?.days.find((d) => d.id === l.dayId)?.title[lang] ??
                      "—"}
                  </T>
                  <T variant="small" muted>
                    {l.durationMin} {t("common.min")}
                  </T>
                </View>
              </View>
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
