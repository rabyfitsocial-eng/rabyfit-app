import { router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { BodyMap, type BodyView } from "@/components/BodyMap";
import { ExerciseRow } from "@/components/ExerciseRow";
import { Button, Card, Chip, Screen, Section, T } from "@/components/ui";
import { filterExercises, sortExercises } from "@/lib/catalog";
import { useCatalog } from "@/lib/exerciseStore";
import { muscleById } from "@/lib/muscles";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

/**
 * Health & Prevention mit interaktiver Körperkarte: Muskel antippen, passende Übungen sehen.
 * Fitness-Wording, keine medizinischen Aussagen.
 */
export default function Health() {
  const { t, lang, colors } = useApp();
  const [view, setView] = useState<BodyView>("front");
  const [muscle, setMuscle] = useState<string | null>(null);

  const catalog = useCatalog();
  const matches = useMemo(
    () =>
      muscle
        ? sortExercises(
            filterExercises(catalog, { muscles: [muscle] }, lang),
            lang,
            [muscle],
          )
        : [],
    [catalog, muscle, lang],
  );

  return (
    <Screen eyebrow={t("areas.healthEyebrow")} title={t("tabs.health")}>
      <T muted>{t("bodymap.intro")}</T>

      <Card style={{ gap: spacing.md, alignItems: "center" }}>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Chip
            label={t("bodymap.front")}
            selected={view === "front"}
            onPress={() => setView("front")}
          />
          <Chip
            label={t("bodymap.back")}
            selected={view === "back"}
            onPress={() => setView("back")}
          />
        </View>
        <BodyMap
          view={view}
          selected={muscle}
          color={colors.prevention}
          height={340}
          onSelect={(m) => setMuscle(m === muscle ? null : m)}
        />
        <T variant="small" muted style={{ textAlign: "center" }}>
          {muscle ? muscleById(muscle)?.name[lang] : t("bodymap.tapHint")}
        </T>
      </Card>

      {muscle && (
        <Section
          title={t("bodymap.exercisesFor", {
            muscle: muscleById(muscle)?.name[lang] ?? "",
          })}
        >
          <View style={{ gap: spacing.sm }}>
            {matches.slice(0, 5).map((e) => (
              <ExerciseRow
                key={e.id}
                exercise={e}
                onPress={() =>
                  router.push({
                    pathname: "/exercise/[id]",
                    params: { id: e.id },
                  })
                }
              />
            ))}
            {matches.length > 5 && (
              <Button
                title={t("bodymap.showAll", { n: matches.length })}
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: "/exercises", params: { muscle } })
                }
              />
            )}
          </View>
        </Section>
      )}

      <T variant="small" faint>
        {t("areas.noMedical")}
      </T>
    </Screen>
  );
}
