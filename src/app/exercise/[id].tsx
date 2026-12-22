import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { BodyMap } from "@/components/BodyMap";
import { FigureHero } from "@/components/FigureHero";
import { MoveDemo } from "@/components/MoveDemo";
import { areaOf, ExerciseRow } from "@/components/ExerciseRow";
import { Button, Card, Row, Screen, Section, T, Tag } from "@/components/ui";
import { exerciseName } from "@/lib/catalog";
import { getExercise } from "@/lib/exerciseStore";
import { muscleById } from "@/lib/muscles";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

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
  const rendered = e.id === "bw_squat";
  const text = e.texts[lang] ?? e.texts.de;
  const equip = e.equipment.length
    ? e.equipment.map((q) => t(`equipment.${q}`)).join(", ")
    : t("library.noEquipment");

  return (
    <Screen
      onBack={() => router.back()}
      showHeaderActions={false}
      hero={
        rendered && (
          <FigureHero figure="squat" width={1.33} left={-0.22} top={-0.1} textAt={370} />
        )
      }
    >
      {/* Gerenderte Figur, wo es sie gibt. Sonst die eigene Animation. */}
      {rendered ? (
        <View style={{ height: 350 }} />
      ) : (
        <MoveDemo exerciseId={e.id} color={color} height={300} />
      )}
      <View style={{ gap: spacing.xs }}>
        <T variant="display">{exerciseName(e, lang)}</T>
        <T muted>
          {e.primaryMuscles
            .map((m) => muscleById(m)?.name[lang])
            .filter(Boolean)
            .join(", ")}
        </T>
      </View>
      {rendered && <MoveDemo exerciseId={e.id} color={color} height={200} />}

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
