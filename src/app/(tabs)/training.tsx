import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { NoPlanCard } from "@/components/NoPlanCard";
import { OpenWorkoutCard } from "@/components/OpenWorkoutCard";
import { Button, Card, Screen, T, Tag } from "@/components/ui";
import { CATALOG } from "@/lib/catalog";
import { exerciseById } from "@/lib/exercises";
import { estimateMinutes, nextPlanDay } from "@/lib/planGenerator";
import { useApp } from "@/state/AppState";
import { radius, spacing } from "@/theme/colors";

export default function Training() {
  const {
    t,
    lang,
    colors,
    plan,
    profile,
    logs,
    regeneratePlan,
    levelTests,
    settings,
  } = useApp();
  if (!profile) return null;
  const today = plan && nextPlanDay(plan, logs);

  return (
    <Screen
      eyebrow={
        plan ? t("training.perWeek", { n: plan.days.length }) : undefined
      }
      title={t("training.yourPlan")}
    >
      <OpenWorkoutCard />
      {!plan && <NoPlanCard />}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/exercises")}
      >
        <Card
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: colors.fitnessSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="search" size={20} color={colors.fitness} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3">{t("library.cardTitle")}</T>
            <T variant="small" muted>
              {t("library.cardText", { n: CATALOG.length })}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </Card>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/level-test")}
      >
        <Card
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: colors.fitnessSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name="speedometer-outline"
              size={20}
              color={colors.fitness}
            />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3">{t("levelTest.cardTitle")}</T>
            <T variant="small" muted>
              {levelTests[0]
                ? t("levelTest.cardDone", {
                    level: t(`levels.${levelTests[0].level}`),
                  })
                : t("levelTest.cardText")}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </Card>
      </Pressable>
      {plan && settings.vision !== false && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/camera")}
        >
          <Card
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: colors.fitnessSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name="videocam-outline"
                size={20}
                color={colors.fitness}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">{t("camera.cardTitle")}</T>
              <T variant="small" muted>
                {t("camera.cardText")}
              </T>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textFaint}
            />
          </Card>
        </Pressable>
      )}
      {/* Büro-Pause (von Home hierher verschoben) */}
      {profile.lifestyle === "sitting" && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/office-break")}
        >
          <Card
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: colors.fitnessSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="cafe-outline" size={20} color={colors.fitness} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">{t("today.officeBreak")}</T>
              <T variant="small" muted>
                {t("today.officeBreakText")}
              </T>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textFaint}
            />
          </Card>
        </Pressable>
      )}
      {/* Hinweise zum Plan (z. B. Gesundheits-Check), vorher auf Home */}
      {plan && plan.hints.length > 0 && (
        <Card style={{ gap: spacing.sm }}>
          {plan.hints.map((h) => (
            <T key={h.de} variant="small" muted>
              {h[lang]}
            </T>
          ))}
        </Card>
      )}
      <View style={{ gap: spacing.md }}>
        {plan?.days.map((day, i) => {
          const isToday = today?.id === day.id;
          return (
            <Pressable
              key={day.id}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/workout/[day]",
                  params: { day: day.id },
                })
              }
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: colors.surface,
                  borderColor: isToday ? colors.accent : "transparent",
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <T
                variant="display"
                faint={!isToday}
                accent={isToday}
                style={{ width: 56 }}
              >
                {String(i + 1).padStart(2, "0")}
              </T>
              <View style={{ flex: 1, gap: 6 }}>
                {day.focus === "athletic" && (
                  <Tag label={t("training.athletics")} />
                )}
                <T variant="h2">{day.title[lang]}</T>
                {day.note && (
                  <T variant="small" faint>
                    {day.note[lang]}
                  </T>
                )}
                <T variant="small" muted numberOfLines={2}>
                  {day.exercises
                    .map((e) => exerciseById(e.exerciseId)?.name[lang])
                    .join(" · ")}
                </T>
                <T variant="label" faint style={{ marginTop: 2 }}>
                  {t("today.exercises", { count: day.exercises.length })} ·{" "}
                  {t("today.duration", { min: estimateMinutes(day) })}
                </T>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textFaint}
              />
            </Pressable>
          );
        })}
      </View>
      {plan && (
        <Button
          title={t("training.regenerate")}
          variant="ghost"
          icon="refresh"
          onPress={regeneratePlan}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
    paddingLeft: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
});
