import { router } from "expo-router";

import { Button, Card, T } from "@/components/ui";
import { planBlock } from "@/lib/health";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

/** Erklärt, warum es gerade keinen Trainingsplan gibt, und was als Nächstes hilft. */
export function NoPlanCard() {
  const { t, colors, profile } = useApp();
  const reason = planBlock(profile?.health) ?? "missing";
  return (
    <Card style={{ gap: spacing.md, borderTopWidth: 2, borderTopColor: colors.accent }}>
      <T variant="h2">{t(`noPlan.${reason}.title`)}</T>
      <T>{t(`noPlan.${reason}.text`)}</T>
      <Button
        title={t(`noPlan.${reason}.button`)}
        onPress={() =>
          router.push({ pathname: "/onboarding", params: { step: "health" } })
        }
      />
    </Card>
  );
}
