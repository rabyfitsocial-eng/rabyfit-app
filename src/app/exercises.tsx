import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { ExerciseRow } from "@/components/ExerciseRow";
import { Button, Chip, Screen, T } from "@/components/ui";
import {
  filterExercises,
  sortExercises,
  type CatalogGoal,
  type CatalogLevel,
  type CatalogLocation,
  type ExerciseFilter,
} from "@/lib/catalog";
import type { Equipment } from "@/lib/exercises";
import { useCatalog } from "@/lib/exerciseStore";
import { MUSCLE_GROUPS } from "@/lib/muscles";
import { useApp } from "@/state/AppState";
import { font, noOutline, spacing } from "@/theme/colors";

const GOALS: CatalogGoal[] = [
  "strength",
  "muscle",
  "fatloss",
  "fitness",
  "athletic",
  "mobility",
  "recovery",
];
const EQUIPMENT: (Equipment | "none")[] = [
  "none",
  "dumbbells",
  "barbell",
  "machines",
  "kettlebell",
  "bands",
  "pullupbar",
  "medball",
];
const LEVELS: CatalogLevel[] = ["beginner", "intermediate", "advanced"];
const LOCATIONS: CatalogLocation[] = ["gym", "home", "outdoor", "office"];
/** So viele Treffer auf einmal; weitere per Knopf (bleibt bei Tausenden Übungen flüssig) */
const PAGE = 40;

function toggle<T>(list: T[] | undefined, v: T): T[] {
  const l = list ?? [];
  return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
}

/** Übungsbibliothek: Suche und Filter laufen direkt auf dem Handy. Mit ?muscle=… vorausgewählt (z. B. aus der Körperkarte). */
export default function Exercises() {
  const { t, lang, colors } = useApp();
  const params = useLocalSearchParams<{ muscle?: string }>();
  const [filter, setFilter] = useState<ExerciseFilter>(() =>
    params.muscle ? { muscles: [params.muscle] } : {},
  );
  const [open, setOpen] = useState(!!params.muscle);

  const catalog = useCatalog();
  const [shown, setShown] = useState(PAGE);
  const results = useMemo(
    () =>
      sortExercises(
        filterExercises(catalog, filter, lang),
        lang,
        filter.muscles,
      ),
    [catalog, filter, lang],
  );
  // Neue Suche oder neuer Filter: wieder oben anfangen
  useEffect(() => setShown(PAGE), [filter]);
  const active =
    (filter.muscles?.length ?? 0) +
    (filter.goals?.length ?? 0) +
    (filter.equipment?.length ?? 0) +
    (filter.levels?.length ?? 0) +
    (filter.locations?.length ?? 0);

  return (
    <Screen
      eyebrow={t("library.eyebrow")}
      title={t("library.title")}
      onBack={() => router.back()}
      showHeaderActions={false}
    >
      <View style={{ gap: spacing.md }}>
        <View
          style={[
            styles.search,
            { borderBottomColor: colors.rule },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={filter.query ?? ""}
            onChangeText={(query) => setFilter((f) => ({ ...f, query }))}
            placeholder={t("library.search")}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t("library.search")}
            style={[font.body, { flex: 1, color: colors.text, padding: 0, ...noOutline }]}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
          }}
        >
          <Chip
            label={`${t("library.filter")}${active ? ` · ${active}` : ""}`}
            selected={open || active > 0}
            onPress={() => setOpen(!open)}
          />
          {active > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setFilter((f) => ({ query: f.query }))}
              style={{ padding: spacing.sm }}
            >
              <T variant="small" muted>
                {t("library.reset")}
              </T>
            </Pressable>
          )}
          <View style={{ flex: 1 }} />
          <T variant="small" muted>
            {results.length === 1
              ? t("library.result")
              : t("library.results", { n: results.length })}
          </T>
        </View>
      </View>

      {open && (
        <View style={{ gap: spacing.lg }}>
          <ChipRow title={t("library.muscle")}>
            {/* Ausgewählte Muskeln zuerst, damit sie sichtbar sind */}
            {[...MUSCLE_GROUPS]
              .sort(
                (a, b) =>
                  Number(!!filter.muscles?.includes(b.id)) -
                  Number(!!filter.muscles?.includes(a.id)),
              )
              .map((m) => (
                <Chip
                  key={m.id}
                  label={m.name[lang]}
                  selected={filter.muscles?.includes(m.id)}
                  onPress={() =>
                    setFilter((f) => ({
                      ...f,
                      muscles: toggle(f.muscles, m.id),
                    }))
                  }
                />
              ))}
          </ChipRow>
          <ChipRow title={t("library.goal")}>
            {GOALS.map((g) => (
              <Chip
                key={g}
                label={t(`library.goals.${g}`)}
                selected={filter.goals?.includes(g)}
                onPress={() =>
                  setFilter((f) => ({ ...f, goals: toggle(f.goals, g) }))
                }
              />
            ))}
          </ChipRow>
          <ChipRow title={t("library.equipment")}>
            {EQUIPMENT.map((e) => (
              <Chip
                key={e}
                label={
                  e === "none" ? t("library.noEquipment") : t(`equipment.${e}`)
                }
                selected={filter.equipment?.includes(e)}
                onPress={() =>
                  setFilter((f) => ({
                    ...f,
                    equipment: toggle(f.equipment, e),
                  }))
                }
              />
            ))}
          </ChipRow>
          <ChipRow title={t("library.level")}>
            {LEVELS.map((l) => (
              <Chip
                key={l}
                label={t(`levels.${l}`)}
                selected={filter.levels?.includes(l)}
                onPress={() =>
                  setFilter((f) => ({ ...f, levels: toggle(f.levels, l) }))
                }
              />
            ))}
          </ChipRow>
          <ChipRow title={t("library.location")}>
            {LOCATIONS.map((l) => (
              <Chip
                key={l}
                label={t(`library.locations.${l}`)}
                selected={filter.locations?.includes(l)}
                onPress={() =>
                  setFilter((f) => ({
                    ...f,
                    locations: toggle(f.locations, l),
                  }))
                }
              />
            ))}
          </ChipRow>
        </View>
      )}

      <View>
        {results.length === 0 ? (
          <T muted>{t("library.noResults")}</T>
        ) : (
          results
            .slice(0, shown)
            .map((e) => (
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
            ))
        )}
        {results.length > shown && (
          <Button
            title={t("library.more", { n: results.length - shown })}
            variant="secondary"
            onPress={() => setShown((n) => n + PAGE)}
          />
        )}
      </View>
    </Screen>
  );
}

function ChipRow({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="label" muted>
        {title}
      </T>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.xl }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    height: 52,
    borderBottomWidth: 1,
  },
});
