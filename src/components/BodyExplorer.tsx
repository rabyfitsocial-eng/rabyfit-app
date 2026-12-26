import { router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { BodyMap } from "@/components/BodyMap";
import { ExerciseRow } from "@/components/ExerciseRow";
import { Segmented } from "@/components/kit";
import { Button, Section, T } from "@/components/ui";
import { filterExercises, sortExercises } from "@/lib/catalog";
import type { BodyView } from "@/lib/bodyMap";
import { haptic } from "@/lib/haptic";
import { useCatalog } from "@/lib/exerciseStore";
import { muscleById } from "@/lib/muscles";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

/** Interaktive Körperkarte: Muskel antippen, passende Übungen sehen. Fitness-Wording, keine medizinischen Aussagen. */
export function BodyExplorer() {
  const { t, lang } = useApp();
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
    <View style={{ gap: spacing.lg }}>

      <Segmented
        items={[
          { key: "front", label: t("bodymap.front") },
          { key: "back", label: t("bodymap.back") },
        ]}
        value={view}
        onChange={setView}
      />
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <T variant="small" muted>
          {t("bodymap.tapHint")}
        </T>
        <BodyMap
          view={view}
          selected={muscle}
          height={400}
          onSelect={(m) => {
            haptic.tick();
            setMuscle(m === muscle ? null : m);
          }}
        />
      </View>

      {muscle && (
        <Section
          title={t("bodymap.exercisesFor", {
            muscle: muscleById(muscle)?.name[lang] ?? "",
          })}
        >
          <View>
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
    </View>
  );
}
