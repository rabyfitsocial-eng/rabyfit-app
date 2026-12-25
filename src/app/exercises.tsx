import { router, useLocalSearchParams } from 'expo-router';

import { Library } from '@/components/Library';
import { Screen } from '@/components/ui';
import { useApp } from '@/state/AppState';

/** Übungsbibliothek als eigene Seite, z. B. aus der Körperkarte mit ?muscle=… */
export default function Exercises() {
  const { t } = useApp();
  const { muscle } = useLocalSearchParams<{ muscle?: string }>();
  return (
    <Screen title={t('library.title')} onBack={() => router.back()} showHeaderActions={false}>
      <Library muscle={muscle} />
    </Screen>
  );
}
