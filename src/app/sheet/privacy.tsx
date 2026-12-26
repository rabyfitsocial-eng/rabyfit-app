import { closeSheet, Sheet } from '@/components/Sheet';
import { Button, T } from '@/components/ui';
import { useApp } from '@/state/AppState';

/** Vollständiger Text zur Einwilligung */
export default function PrivacySheet() {
  const { t } = useApp();
  return (
    <Sheet title={t('onboarding.consentTitle')}>
      <T>{t('onboarding.consentText')}</T>
      <T variant="small" muted>
        {t('onboarding.disclaimer')}
      </T>
      <Button title={t('notice.ok')} onPress={closeSheet} />
    </Sheet>
  );
}
