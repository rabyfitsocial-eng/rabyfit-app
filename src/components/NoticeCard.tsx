import { Button, Card, T } from "@/components/ui";
import { useApp } from "@/state/AppState";
import { spacing } from "@/theme/colors";

/** Sagt ehrlich, wenn mit den gespeicherten Daten etwas nicht gestimmt hat. */
export function NoticeCard() {
  const { t, colors, notice, dismissNotice } = useApp();
  if (!notice) return null;
  return (
    <Card style={{ gap: spacing.md, borderTopWidth: 2, borderTopColor: colors.accent }}>
      <T variant="h3">{t(`notice.${notice}.title`)}</T>
      <T variant="small">{t(`notice.${notice}.text`)}</T>
      <Button
        title={t("notice.ok")}
        variant="secondary"
        onPress={dismissNotice}
      />
    </Card>
  );
}
