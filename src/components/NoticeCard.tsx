import { Band, Button, T } from "@/components/ui";
import { useApp } from "@/state/AppState";

/** Sagt ehrlich, wenn mit den gespeicherten Daten etwas nicht gestimmt hat. */
export function NoticeCard() {
  const { t, notice, dismissNotice } = useApp();
  if (!notice) return null;
  return (
    <Band>
      <T variant="h3">{t(`notice.${notice}.title`)}</T>
      <T variant="small">{t(`notice.${notice}.text`)}</T>
      <Button
        title={t("notice.ok")}
        variant="secondary"
        onPress={dismissNotice}
      />
    </Band>
  );
}
