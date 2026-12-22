import { router } from "expo-router";
import { View } from "react-native";

import { FigureHero } from "@/components/FigureHero";
import { NoPlanCard } from "@/components/NoPlanCard";
import { OpenWorkoutCard } from "@/components/OpenWorkoutCard";
import { Button, Row, Screen, Section, Slashes, T } from "@/components/ui";
import { CATALOG } from "@/lib/catalog";
import { exerciseById } from "@/lib/exercises";
import { estimateMinutes, nextPlanDay } from "@/lib/planGenerator";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

export default function Training() {
  const { t, lang, plan, profile, logs, regeneratePlan, levelTests, settings } =
    useApp();
  if (!profile) return null;
  const today = plan && nextPlanDay(plan, logs);
  const open = (day: string) =>
    router.push({ pathname: "/workout/[day]", params: { day } });

  return (
    <Screen
      title={today ? undefined : t("training.yourPlan")}
      hero={
        today && (
          <FigureHero figure="squat" width={1.95} left={-0.31} top={-0.36} textAt={220} />
        )
      }
    >
      {today && <View style={{ height: 200 }} />}
      <OpenWorkoutCard />
      {!plan && <NoPlanCard />}

      {/* Nächste Einheit: ein Strich je Satz */}
      {today && (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.xs }}>
            <T variant="label" muted>
              {t("today.nextWorkout")}
            </T>
            <T variant="display">{today.title[lang]}</T>
            <T muted>{t("today.duration", { min: estimateMinutes(today) })}</T>
          </View>
          <View>
            {today.exercises.map((e) => {
              const ex = exerciseById(e.exerciseId);
              return (
                <Row
                  key={e.exerciseId}
                  title={ex?.name[lang] ?? ""}
                  value={ex?.timed ? `${e.reps} s` : String(e.reps)}
                  onPress={() =>
                    router.push({
                      pathname: "/exercise/[id]",
                      params: { id: e.exerciseId },
                    })
                  }
                >
                  <Slashes done={0} total={e.sets} />
                </Row>
              );
            })}
          </View>
          <Button title={t("today.start")} onPress={() => open(today.id)} />
        </View>
      )}

      {plan && (
        <Section title={t("training.yourPlan")}>
          <View>
            {plan.days.map((day) => (
              <Row
                key={day.id}
                title={day.title[lang]}
                accent={today?.id === day.id}
                hint={[
                  day.focus === "athletic" ? t("training.athletics") : null,
                  t("today.exercises", { count: day.exercises.length }),
                  day.note?.[lang],
                ]
                  .filter(Boolean)
                  .join(" · ")}
                value={t("today.duration", { min: estimateMinutes(day) })}
                onPress={() => open(day.id)}
              />
            ))}
          </View>
          {/* Hinweise zum Plan, z. B. aus dem Gesundheits-Check */}
          {plan.hints.map((h) => (
            <T key={h.de} variant="small" muted>
              {h[lang]}
            </T>
          ))}
        </Section>
      )}

      <Section title={t("training.more")}>
        <View>
          <Row
            title={t("library.cardTitle")}
            value={String(CATALOG.length)}
            onPress={() => router.push("/exercises")}
          />
          <Row
            title={t("levelTest.cardTitle")}
            hint={
              levelTests[0]
                ? t("levelTest.cardDone", {
                    level: t(`levels.${levelTests[0].level}`),
                  })
                : t("levelTest.cardText")
            }
            onPress={() => router.push("/level-test")}
          />
          {plan && settings.vision !== false && (
            <Row
              title={t("camera.cardTitle")}
              hint={t("camera.cardText")}
              onPress={() => router.push("/camera")}
            />
          )}
          {profile.lifestyle === "sitting" && (
            <Row
              title={t("today.officeBreak")}
              hint={t("today.officeBreakText")}
              onPress={() => router.push("/office-break")}
            />
          )}
        </View>
      </Section>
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
