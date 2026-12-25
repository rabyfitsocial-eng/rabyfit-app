import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Band, Button, ProgressBar, T } from "@/components/ui";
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
    <Band>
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
      <ProgressBar progress={doneSets(draft) / Math.max(1, totalSets(draft))} height={5} />
      {confirm ? (
        <>
          <T>{t("open.discardConfirm", { n: doneSets(draft) })}</T>
          <View>
            <Button
              title={t("common.back")}
              variant="secondary"
              onPress={() => setConfirm(false)}
            />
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
            <Button
              icon="play"
              title={t("open.continue")}
              onPress={onContinue ?? resume}
            />
          )}
          <View>
            <Button
              title={t("open.save")}
              variant="secondary"
              onPress={async () => {
                cancelRest();
                await finishWorkout(draft);
                onClosed?.();
              }}
            />
            <Button
              title={t("open.discard")}
              variant="ghost"
              onPress={() => setConfirm(true)}
            />
          </View>
        </>
      )}
    </Band>
  );
}
