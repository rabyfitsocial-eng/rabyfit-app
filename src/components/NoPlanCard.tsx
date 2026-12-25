import { router } from "expo-router";

import { Band, Button, T } from "@/components/ui";
import { planBlock } from "@/lib/health";
import { useApp } from "@/state/AppState";

/** Erklärt, warum es gerade keinen Trainingsplan gibt, und was als Nächstes hilft. */
export function NoPlanCard() {
  const { t, profile } = useApp();
  const reason = planBlock(profile?.health) ?? "missing";
  return (
    <Band>
      <T variant="h2">{t(`noPlan.${reason}.title`)}</T>
      <T>{t(`noPlan.${reason}.text`)}</T>
      <Button
        title={t(`noPlan.${reason}.button`)}
        onPress={() =>
          router.push({ pathname: "/onboarding", params: { step: "health" } })
        }
      />
    </Band>
  );
}
