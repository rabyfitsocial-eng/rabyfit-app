import { router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";

import { BodyMap } from "@/components/BodyMap";
import { MoveDemo } from "@/components/MoveDemo";
import { areaOf, ExerciseRow } from "@/components/ExerciseRow";
import { Button, Card, Screen, Section, T, Tag } from "@/components/ui";
import { exerciseName } from "@/lib/catalog";
import { getExercise } from "@/lib/exerciseStore";
import { muscleById } from "@/lib/muscles";
import { useApp } from "@/state/AppState";
import { radius, spacing } from "@/theme/colors";

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, colors, plan } = useApp();
  const e = id ? getExercise(id) : undefined;

  if (!e) {
    return (
      <Screen onBack={() => router.back()} showHeaderActions={false}>
        <T>{t("library.notFound")}</T>
      </Screen>
    );
  }

  const area = areaOf(e.pattern);
  const color = colors[area];
  const soft = colors[`${area}Soft` as const];
  const text = e.texts[lang] ?? e.texts.de;
  const equip = e.equipment.length
    ? e.equipment.map((q) => t(`equipment.${q}`)).join(", ")
    : t("library.noEquipment");

  return (
    <Screen
      onBack={() => router.back()}
      showHeaderActions={false}
      title={exerciseName(e, lang)}
    >
      {/* Bewegungsablauf (eigene Animation) */}
      <Card style={{ alignItems: "center", gap: spacing.xs }}>
        <MoveDemo exerciseId={e.id} color={color} height={200} />
      </Card>

      {e.status !== "freigegeben" && (
        <View style={{ gap: spacing.xs }}>
          <Tag label={t("library.notApproved")} />
          <T variant="small" muted>
            {t("library.notApprovedText")}
          </T>
        </View>
      )}

      {plan && e.pattern === "squat" && (
        <Button
          title={t("camera.cardTitle")}
          icon="videocam-outline"
          variant="secondary"
          onPress={() => router.push("/camera")}
        />
      )}

      {/* Steckbrief */}
      <Card
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          rowGap: spacing.lg,
          columnGap: 0,
        }}
      >
        <Fact label={t("library.level")} value={t(`levels.${e.level}`)} />
        <Fact
          label={t("library.type")}
          value={`${e.timed ? t("library.timed") : t("library.reps")}${e.perSide ? `, ${t("library.perSide")}` : ""}`}
        />
        <Fact label={t("library.equipment")} value={equip} />
        <Fact
          label={t("library.location")}
          value={e.locations.map((l) => t(`library.locations.${l}`)).join(", ")}
        />
        <Fact
          label={t("library.goal")}
          value={e.goals.map((g) => t(`library.goals.${g}`)).join(", ")}
          wide
        />
      </Card>

      {/* Muskeln */}
      <Card style={{ alignItems: "center", gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.lg }}>
          {(["front", "back"] as const).map((v) => (
            <BodyMap
              key={v}
              view={v}
              height={220}
              color={color}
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
        <T variant="small" muted>
          {t("bodymap.musclesTitle")}
        </T>
      </Card>
      <Section title={t("library.primary")}>
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}
        >
          {e.primaryMuscles.map((m) => (
            <MusclePill
              key={m}
              label={muscleById(m)?.name[lang] ?? m}
              bg={color}
              fg={colors.onAccent}
              onPress={() =>
                router.push({ pathname: "/exercises", params: { muscle: m } })
              }
            />
          ))}
        </View>
      </Section>
      {e.secondaryMuscles.length > 0 && (
        <Section title={t("library.secondary")}>
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}
          >
            {e.secondaryMuscles.map((m) => (
              <MusclePill
                key={m}
                label={muscleById(m)?.name[lang] ?? m}
                bg={soft}
                fg={colors.text}
                onPress={() =>
                  router.push({ pathname: "/exercises", params: { muscle: m } })
                }
              />
            ))}
          </View>
        </Section>
      )}

      {/* Ausführung und Fehler: nur geprüfte Inhalte */}
      {text?.cues.length ? (
        <BulletList title={t("library.cues")} items={text.cues} />
      ) : null}
      {text?.mistakes.length ? (
        <BulletList title={t("library.mistakes")} items={text.mistakes} />
      ) : null}
      {!text?.cues.length && !text?.mistakes.length && (
        <Card>
          <T variant="h3">{t("library.cues")}</T>
          <T variant="small" muted style={{ marginTop: spacing.xs }}>
            {t("library.pending")}
          </T>
        </Card>
      )}

      {e.alternatives.length > 0 && (
        <Section title={t("library.alternatives")}>
          <View style={{ gap: spacing.sm }}>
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

function Fact({
  label,
  value,
  wide,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <View
      style={{ width: wide ? "100%" : "50%", gap: 2, paddingRight: spacing.sm }}
    >
      <T variant="label" muted>
        {label}
      </T>
      <T variant="h3">{value}</T>
    </View>
  );
}

function MusclePill({
  label,
  bg,
  fg,
  onPress,
}: {
  label: string;
  bg: string;
  fg: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        backgroundColor: bg,
        paddingHorizontal: spacing.md,
        paddingVertical: 8,
        borderRadius: radius.pill,
      }}
    >
      <T variant="small" style={{ color: fg, fontFamily: "Inter_600SemiBold" }}>
        {label}
      </T>
    </Pressable>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return (
    <Section title={title}>
      <Card style={{ gap: spacing.sm }}>
        {items.map((it, i) => (
          <T key={i}>• {it}</T>
        ))}
      </Card>
    </Section>
  );
}
