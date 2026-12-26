import { router } from 'expo-router';
import { View } from 'react-native';

import { ExerciseThumb } from '@/components/kit';
import { Sheet } from '@/components/Sheet';
import { Row, T } from '@/components/ui';
import type { VisionKind } from '@/lib/pose/rules';
import { useApp } from '@/state/AppState';

const KINDS: { kind: VisionKind; picture: string }[] = [
  { kind: 'squat', picture: 'bw_squat' },
  { kind: 'pushup', picture: 'pushup' },
  { kind: 'press', picture: 'db_ohp' },
];

/** Übung für die Kamera wählen */
export default function VisionSheet() {
  const { t } = useApp();
  return (
    <Sheet title="Vision" text={t('visionSheet.text')}>
      <View>
        {KINDS.map(({ kind, picture }) => (
          <Row key={kind} lead={<ExerciseThumb id={picture} raised />} title={t(`visionSheet.${kind}`)} onPress={() => router.replace({ pathname: '/camera', params: { kind } })} />
        ))}
      </View>
      <T variant="small" muted>
        {t('visionSheet.privacy')}
      </T>
    </Sheet>
  );
}
