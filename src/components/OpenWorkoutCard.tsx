import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button, Card, T } from "@/components/ui";
import { planBlock } from "@/lib/health";
import { doneSets, totalSets } from "@/lib/workoutDraft";
import { useApp } from "@/state/AppState";
import { cancelRest } from "@/state/restSignal";
import { draftStore, useWorkoutDraft } from "@/state/storage";
import { spacing } from "@/theme/colors";

/** Ein angefangenes Training geht nie still verloren: fortsetzen, speichern oder bewusst verwerfen. */
export function OpenWorkoutCard({
  onContinue,
  onClosed,
}: {
  onContinue?: () => void;
  onClosed?: () => void;
}) {
  const { t, lang, colors, logs, profile, finishWorkout } = useApp();
  const draft = useWorkoutDraft();
  const [confirm, setConfirm] = useState(false);
  if (!draft || !doneSets(draft) || logs.some((l) => l.id === draft.id))
    return null;

  const when = new Date(draft.savedAt).toLocaleString(
    lang === "de" ? "de-DE" : "en-GB",
    {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    },
  );
  const resume = () =>
    router.push({
      pathname: "/workout/[day]",
      params: { day: draft.day.id, resume: "1" },
    });
  return (
    <Card
      style={{
        gap: spacing.md,
        borderWidth: 1.5,
        borderColor: colors.accentText,
      }}
    >
      <View style={{ gap: spacing.xs }}>
        <T variant="label" accent>
          {t("open.title")}
        </T>
        <T variant="h2">{draft.day.title[lang]}</T>
        <T variant="small" muted>
          {t("open.text", {
            done: doneSets(draft),
            total: totalSets(draft),
            when,
          })}
        </T>
      </View>
      {confirm ? (
        <>
          <T>{t("open.discardConfirm", { n: doneSets(draft) })}</T>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Button
              title={t("common.back")}
              variant="secondary"
              onPress={() => setConfirm(false)}
              style={{ flex: 1 }}
            />
            <Button
              title={t("open.discard")}
              variant="danger"
              onPress={() => {
                cancelRest();
                draftStore.set(null).catch(() => undefined);
                onClosed?.();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </>
      ) : (
        <>
          {/* Nach neuen Warnzeichen nur noch speichern oder verwerfen */}
          {!planBlock(profile?.health) && (
            <Button
              title={t("open.continue")}
              icon="arrow-forward"
              onPress={onContinue ?? resume}
            />
          )}
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Button
              title={t("open.save")}
              variant="secondary"
              onPress={async () => {
                cancelRest();
                await finishWorkout(draft);
                onClosed?.();
              }}
              style={{ flex: 1 }}
            />
            <Button
              title={t("open.discard")}
              variant="ghost"
              onPress={() => setConfirm(true)}
              style={{ flex: 1 }}
            />
          </View>
        </>
      )}
    </Card>
  );
}
