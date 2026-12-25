import { router } from 'expo-router';

import { BodyExplorer } from '@/components/BodyExplorer';
import { Screen } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';

/** Körperkarte als eigene Seite. Dieselbe Karte steht auch unter Training. */
export default function Health() {
  const { t } = useApp();
  return (
    <Screen title={t('today.bodyTitle')} onBack={FEATURES.nutrition ? () => router.navigate('/training') : undefined}>
      <BodyExplorer />
    </Screen>
  );
}
