import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button, ProgressBar, T } from "@/components/ui";
import { WorkoutBand } from "@/components/WorkoutBand";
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
  const { t, lang, logs, profile, finishWorkout } = useApp();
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
    <View style={{ gap: spacing.sm }}>
      <WorkoutBand
        label={t("open.title")}
        title={draft.day.title[lang]}
        meta={[{ icon: "clock", text: when }]}
        figure={draft.day.exercises.map((e) => e.exerciseId)}
        height={132}
        aside={
          <View style={{ width: 150, gap: 6, marginTop: spacing.sm }}>
            <T variant="label" muted>
              {t("today.setsOf", { done: doneSets(draft), total: totalSets(draft) })}
            </T>
            <ProgressBar progress={doneSets(draft) / Math.max(1, totalSets(draft))} height={5} />
          </View>
        }
      />
      {confirm ? (
        <>
          <T style={{ marginTop: spacing.sm }}>{t("open.discardConfirm", { n: doneSets(draft) })}</T>
          <View style={{ flexDirection: "row", gap: spacing.xl }}>
            <Button title={t("common.back")} variant="ghost" onPress={() => setConfirm(false)} />
            <Button
              title={t("open.discard")}
              variant="danger"
              onPress={() => {
                cancelRest();
                draftStore.set(null).catch(() => undefined);
                onClosed?.();
              }}
            />
          </View>
        </>
      ) : (
        <>
          {/* Nach neuen Warnzeichen nur noch speichern oder verwerfen */}
          {!planBlock(profile?.health) && (
            <Button icon="play" title={t("open.continue")} onPress={onContinue ?? resume} style={{ marginTop: spacing.sm }} />
          )}
          <View style={{ flexDirection: "row", gap: spacing.xl }}>
            <Button
              title={t("open.save")}
              variant="ghost"
              onPress={async () => {
                cancelRest();
                await finishWorkout(draft);
                onClosed?.();
              }}
            />
            <Button title={t("open.discard")} variant="ghost" onPress={() => setConfirm(true)} />
          </View>
        </>
      )}
    </View>
  );
}
