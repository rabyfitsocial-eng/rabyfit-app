import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { BodyMap } from "@/components/BodyMap";
import { NoPlanCard } from "@/components/NoPlanCard";
import { NoticeCard } from "@/components/NoticeCard";
import { OpenWorkoutCard } from "@/components/OpenWorkoutCard";
import { ReadinessRing } from "@/components/ReadinessRing";
import { Button, Card, Screen, T } from "@/components/ui";
import { CATALOG } from "@/lib/catalog";
import { exerciseById } from "@/lib/exercises";
import { isDeloadWeek, nextPlanDay } from "@/lib/planGenerator";
import {
  checkInFor,
  localDay,
  readinessLevel,
  readinessScore,
} from "@/lib/readiness";
import { logsThisWeek, weekStreak } from "@/lib/stats";
import { todayKey, useApp } from "@/state/AppState";
import { radius, spacing } from "@/theme/colors";

/** Begrüßung nach Uhrzeit: 5–10 Morgen, 11–17 Tag, 18–21 Abend, sonst Nacht. */
export function greetingKey(hour: number) {
  if (hour >= 5 && hour < 11) return "today.morning";
  if (hour >= 11 && hour < 18) return "today.afternoon";
  if (hour >= 18 && hour < 22) return "today.evening";
  return "today.night";
}

export default function Today() {
  const { t, lang, colors, scheme, plan, profile, logs, checkins, settings } =
    useApp();
  const checkIn = checkInFor(checkins);
  if (!profile) return null;

  const now = new Date();
  // Der Plan ist eine Reihenfolge: verpasste Tage verschieben ihn einfach.
  const day = plan && nextPlanDay(plan, logs);
  const doneToday = logs.some((l) => localDay(new Date(l.date)) === todayKey());
  const week = logsThisWeek(logs);
  const weekGoal = plan?.days.length ?? 0;
  const hour = now.getHours();
  const greeting = t(greetingKey(hour));
  const dateLabel = now.toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const deload = !!plan && isDeloadWeek(plan, profile, now);
  const freshWeek = week.length === 0 && logs.length > 0;

  const heroGradient: [string, string] =
    scheme === "dark"
      ? ["#4A2414", colors.surface]
      : ["#FFE2CC", colors.surface];

  return (
    <Screen eyebrow={dateLabel} title={greeting}>
      <NoticeCard />
      <OpenWorkoutCard />
      {/* Nächstes Training */}
      {!day ? (
        <NoPlanCard />
      ) : (
        <LinearGradient
          colors={heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={{ gap: spacing.sm }}>
            <T variant="label" accent>
              {doneToday ? t("today.doneToday") : t("today.nextWorkout")}
            </T>
            <T variant="display" style={{ maxWidth: "85%" }}>
              {day.title[lang]}
            </T>
            {freshWeek && !doneToday && <T muted>{t("today.newWeek")}</T>}
            {day.note && (
              <T variant="small" muted>
                {day.note[lang]}
              </T>
            )}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.lg }}>
            <MetaItem
              icon="time-outline"
              text={t("today.duration", { min: day.minutes })}
            />
            <MetaItem
              icon="layers-outline"
              text={t("today.exercises", { count: day.exercises.length })}
            />
          </View>
          <View style={{ gap: 6 }}>
            {day.exercises.slice(0, 3).map((e) => (
              <T key={e.exerciseId} variant="small" muted numberOfLines={1}>
                {exerciseById(e.exerciseId)?.name[lang]}
              </T>
            ))}
          </View>
          {deload && (
            <T variant="small" accent>
              {t("today.deload")}
            </T>
          )}
          <Button
            title={t("today.start")}
            icon="arrow-forward"
            variant={doneToday ? "secondary" : "primary"}
            onPress={() =>
              router.push({
                pathname: "/workout/[day]",
                params: { day: day.id },
              })
            }
          />
        </LinearGradient>
      )}

      {/* RABYFIT Vision: Kamera-Technik-Check (in den Einstellungen abschaltbar) */}
      {plan && settings.vision !== false && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("today.visionTitle")}
          onPress={() => router.push("/camera")}
        >
          <LinearGradient
            colors={
              scheme === "dark"
                ? ["#4A2414", "#1B100A"]
                : ["#FFE2CC", colors.surface]
            }
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.vision, { borderColor: colors.accentText }]}
          >
            <View
              style={[
                styles.visionIcon,
                { backgroundColor: colors.accentSoft },
              ]}
            >
              <Ionicons
                name="scan-outline"
                size={28}
                color={colors.accentText}
              />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <VisionBadge />
              <T variant="h3">{t("today.visionTitle")}</T>
              <T variant="small" muted>
                {t("today.visionText")}
              </T>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
            />
          </LinearGradient>
        </Pressable>
      )}

      {/* Tagesform und Übungen */}
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <Pressable
          accessibilityRole="button"
          style={{ flex: 1 }}
          onPress={() => router.push("/recovery")}
        >
          <Card style={styles.tile}>
            {checkIn ? (
              <ReadinessRing
                score={readinessScore(checkIn)}
                size={44}
                stroke={5}
              />
            ) : (
              <View
                style={[
                  styles.tileIcon,
                  { backgroundColor: colors.recoverySoft },
                ]}
              >
                <Ionicons
                  name="pulse-outline"
                  size={20}
                  color={colors.recovery}
                />
              </View>
            )}
            <View style={{ gap: 2 }}>
              <T variant="h3">{t("today.readinessTile")}</T>
              <T variant="small" muted numberOfLines={2}>
                {checkIn
                  ? t(
                      `recovery.levels.${readinessLevel(readinessScore(checkIn))}`,
                    )
                  : t("today.readinessTodo")}
              </T>
            </View>
          </Card>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={{ flex: 1 }}
          onPress={() => router.push("/exercises")}
        >
          <Card style={styles.tile}>
            <View
              style={[styles.tileIcon, { backgroundColor: colors.fitnessSoft }]}
            >
              <Ionicons
                name="barbell-outline"
                size={20}
                color={colors.fitness}
              />
            </View>
            <View style={{ gap: 2 }}>
              <T variant="h3">{t("today.libraryTile")}</T>
              <T variant="small" muted numberOfLines={2}>
                {t("today.libraryText", { n: CATALOG.length })}
              </T>
            </View>
          </Card>
        </Pressable>
      </View>

      {/* Körperkarte */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("today.bodyTitle")}
        onPress={() => router.push("/health")}
      >
        <Card
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.lg,
          }}
        >
          <View pointerEvents="none">
            <BodyMap view="front" height={96} color={colors.prevention} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3">{t("today.bodyTitle")}</T>
            <T variant="small" muted>
              {t("today.bodyText")}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Card>
      </Pressable>

      {/* Woche und Serie */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/progress")}
      >
        <View style={[styles.strip, { backgroundColor: colors.surface }]}>
          <T variant="small" muted>
            {t("today.weekStrip")}{" "}
            <T variant="small">
              {weekGoal
                ? t("today.weekUnits", { done: week.length, total: weekGoal })
                : week.length}
            </T>
          </T>
          <T variant="small" muted>
            {t("today.streak")}{" "}
            <T variant="small">
              {weekStreak(logs)} {t("today.weeks")}
            </T>
          </T>
        </View>
      </Pressable>
    </Screen>
  );
}

export function VisionBadge() {
  const { colors, t } = useApp();
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: colors.accent,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 7,
      }}
    >
      <T
        variant="label"
        style={{ color: colors.onAccent, fontSize: 10, letterSpacing: 1.6 }}
      >
        {t("today.visionBadge")}
      </T>
    </View>
  );
}

function MetaItem({
  icon,
  text,
}: {
  icon: "time-outline" | "layers-outline";
  text: string;
}) {
  const { colors } = useApp();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <T variant="small" muted>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.lg,
    overflow: "hidden",
  },
  vision: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  visionIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  tile: { gap: spacing.md, minHeight: 124, justifyContent: "space-between" },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  strip: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
});
