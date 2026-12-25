import { router } from "expo-router";
import { View } from "react-native";

import { BodyMap } from "@/components/BodyMap";
import { NoPlanCard } from "@/components/NoPlanCard";
import { OpenWorkoutCard } from "@/components/OpenWorkoutCard";
import { Button, Fold, Lead, Row, Screen, Section, Slashes, T } from "@/components/ui";
import { FEATURES } from "@/config/features";
import { CATALOG, catalogById } from "@/lib/catalog";
import { exerciseById } from "@/lib/exercises";
import { estimateMinutes, nextPlanDay } from "@/lib/planGenerator";
import { doneSets } from "@/lib/workoutDraft";
import { useApp } from "@/state/AppState";
import { useWorkoutDraft } from "@/state/storage";
import { spacing } from "@/theme/colors";

export default function Training() {
  const { t, lang, plan, profile, logs, regeneratePlan, levelTests } =
    useApp();
  const draft = useWorkoutDraft();
  if (!profile) return null;
  const today = plan && nextPlanDay(plan, logs);
  const open = (day: string) =>
    router.push({ pathname: "/workout/[day]", params: { day } });

  // Hauptmuskel voll, Hilfsmuskel schwächer
  const muscles: Record<string, number> = {};
  for (const e of today?.exercises ?? []) {
    const ex = catalogById(e.exerciseId);
    for (const m of ex?.secondaryMuscles ?? []) muscles[m] = Math.max(muscles[m] ?? 0, 0.4);
    for (const m of ex?.primaryMuscles ?? []) muscles[m] = 1;
  }

  return (
    <Screen area={t("tabs.training")}>
      <OpenWorkoutCard />
      {!plan && <NoPlanCard />}

      {today && (
        <Lead
          label={t("today.nextWorkout")}
          title={today.title[lang]}
          text={`${t("today.exercises", { count: today.exercises.length })}, ${t("today.duration", { min: estimateMinutes(today) })}`}
        >
          <Button title={t("today.start")} variant={draft && doneSets(draft) > 0 ? "secondary" : "primary"} onPress={() => open(today.id)} />
        </Lead>
      )}

      {/* Nächste Einheit: ein Strich je Satz */}
      {today && (
        <Section title={t("training.exercises")}>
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
        </Section>
      )}

      {/* Zeigt, was die Einheit trainiert. Antippen führt zu den Übungen für den Muskel. */}
      {today && (
        <Section title={t("bodymap.musclesTitle")}>
          <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing.xl }}>
            {(["front", "back"] as const).map((v) => (
              <BodyMap
                key={v}
                view={v}
                height={260}
                highlight={muscles}
                onSelect={(m) => router.push({ pathname: "/exercises", params: { muscle: m } })}
              />
            ))}
          </View>
        </Section>
      )}

      <Section title={t("training.more")}>
        <View>
        {plan && (
          <Fold title={t("training.yourPlan")} value={t("training.days", { n: plan.days.length })}>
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
            <Button
              title={t("training.regenerate")}
              variant="secondary"
              onPress={regeneratePlan}
            />
          </Fold>
        )}
          <Row
            title={t("library.cardTitle")}
            value={String(CATALOG.length)}
            onPress={() => router.push("/exercises")}
          />
          {FEATURES.nutrition && (
            <Row title={t("today.bodyTitle")} hint={t("today.bodyText")} onPress={() => router.push("/health")} />
          )}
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
          {profile.lifestyle === "sitting" && (
            <Row
              title={t("today.officeBreak")}
              hint={t("today.officeBreakText")}
              onPress={() => router.push("/office-break")}
            />
          )}
        </View>
      </Section>
    </Screen>
  );
}
