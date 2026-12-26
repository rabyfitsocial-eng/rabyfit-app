import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { BodyMap } from "@/components/BodyMap";
import { MoveDemo } from "@/components/MoveDemo";
import { ExerciseRow } from "@/components/ExerciseRow";
import { Row, Screen, Section, T, Tag } from "@/components/ui";
import { exerciseName } from "@/lib/catalog";
import { getExercise } from "@/lib/exerciseStore";
import { muscleById } from "@/lib/muscles";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, plan } = useApp();
  const e = id ? getExercise(id) : undefined;

  if (!e) {
    return (
      <Screen onBack={() => router.back()} showHeaderActions={false}>
        <T>{t("library.notFound")}</T>
      </Screen>
    );
  }

  const text = e.texts[lang] ?? e.texts.de;
  const equip = e.equipment.length
    ? e.equipment.map((q) => t(`equipment.${q}`)).join(", ")
    : t("library.noEquipment");

  return (
    <Screen onBack={() => router.back()} showHeaderActions={false}>
      <MoveDemo exerciseId={e.id} height={340} views />
      <View style={{ gap: spacing.xs }}>
        <T variant="display">{exerciseName(e, lang)}</T>
        <T muted>
          {e.primaryMuscles
            .map((m) => muscleById(m)?.name[lang])
            .filter(Boolean)
            .join(", ")}
        </T>
      </View>

      {e.status !== "freigegeben" && (
        <View style={{ gap: spacing.xs }}>
          <Tag label={t("library.notApproved")} />
          <T variant="small" muted>
            {t("library.notApprovedText")}
          </T>
        </View>
      )}

      {plan && e.pattern === "squat" && (
        <Row
          title={t("camera.cardTitle")}
          onPress={() => router.push("/camera")}
        />
      )}

      {/* Steckbrief */}
      <View>
        <Row title={t("library.level")} value={t(`levels.${e.level}`)} />
        <Row
          title={t("library.type")}
          value={`${e.timed ? t("library.timed") : t("library.reps")}${e.perSide ? `, ${t("library.perSide")}` : ""}`}
        />
        <Row title={t("library.equipment")} value={equip} />
        <Row
          title={t("library.location")}
          value={e.locations.map((l) => t(`library.locations.${l}`)).join(", ")}
        />
        <Row
          title={t("library.goal")}
          value={e.goals.map((g) => t(`library.goals.${g}`)).join(", ")}
        />
      </View>

      {/* Muskeln */}
      <Section title={t("bodymap.musclesTitle")}>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing.xl }}>
          {(["front", "back"] as const).map((v) => (
            <BodyMap
              key={v}
              view={v}
              height={300}
              highlight={Object.fromEntries([
                ...e.secondaryMuscles.map((m) => [m, 0.4]),
                ...e.primaryMuscles.map((m) => [m, 1]),
              ])}
              onSelect={(m) =>
                router.push({ pathname: "/exercises", params: { muscle: m } })
              }
            />
          ))}
        </View>
      <View>
        {[
          ...e.primaryMuscles.map((m) => ({ m, role: "library.primaryOne" })),
          ...e.secondaryMuscles.map((m) => ({ m, role: "library.secondaryOne" })),
        ].map(({ m, role }) => (
          <Row
            key={m}
            title={muscleById(m)?.name[lang] ?? m}
            value={t(role)}
            onPress={() =>
              router.push({ pathname: "/exercises", params: { muscle: m } })
            }
          />
        ))}
        </View>
      </Section>

      {/* Ausführung und Fehler: nur geprüfte Inhalte */}
      {text?.cues.length ? (
        <BulletList title={t("library.cues")} items={text.cues} />
      ) : null}
      {text?.mistakes.length ? (
        <BulletList title={t("library.mistakes")} items={text.mistakes} />
      ) : null}
      {!text?.cues.length && !text?.mistakes.length && (
        <Section title={t("library.cues")}>
          <T variant="small" muted>
            {t("library.pending")}
          </T>
        </Section>
      )}

      {e.alternatives.length > 0 && (
        <Section title={t("library.alternatives")}>
          <View>
            {e.alternatives.map((a) => {
              const alt = getExercise(a);
              return alt ? (
                <ExerciseRow
                  key={a}
                  exercise={alt}
                  onPress={() =>
                    router.push({
                      pathname: "/exercise/[id]",
                      params: { id: a },
                    })
                  }
                />
              ) : null;
            })}
          </View>
        </Section>
      )}

      <T variant="small" faint>
        {t("library.provisional")}
      </T>
    </Screen>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return (
    <Section title={title}>
      <View style={{ gap: spacing.sm }}>
        {items.map((it, i) => (
          <View key={i} style={{ flexDirection: "row", gap: spacing.md }}>
            <T variant="h3" accent style={{ width: 20 }}>
              {i + 1}
            </T>
            <T style={{ flex: 1 }}>{it}</T>
          </View>
        ))}
      </View>
    </Section>
  );
}
