import { View } from 'react-native';
import { areaOfPattern } from '@/lib/areas';

import { ExerciseThumb } from '@/components/kit';
import { Row, Slashes } from '@/components/ui';
import { exerciseName, type CatalogExercise } from '@/lib/catalog';
import { muscleById } from '@/lib/muscles';
import { useApp } from '@/state/AppState';

/** Bereich einer Übung für die Farbe: Recovery (Beweglichkeit, Büro), Prevention (Rumpf), sonst Fitness */
export const areaOf = areaOfPattern;

const LEVEL_DOTS = { beginner: 1, intermediate: 2, advanced: 3 } as const;

export function ExerciseRow({ exercise: e, onPress }: { exercise: CatalogExercise; onPress: () => void }) {
  const { t, lang, colors } = useApp();
  const muscles = e.primaryMuscles.map((m) => muscleById(m)?.name[lang]).filter(Boolean).join(', ');
  const equip = e.equipment.length ? e.equipment.map((q) => t(`equipment.${q}`)).join(', ') : t('library.noEquipment');
  return (
    <Row
      lead={<ExerciseThumb id={e.id} />}
      title={exerciseName(e, lang)}
      hint={`${muscles} · ${equip}`}
      onPress={onPress}
    >
      <View accessibilityLabel={t(`levels.${e.level}`)}>
        <Slashes done={LEVEL_DOTS[e.level]} total={3} height={13} color={colors[areaOf(e.pattern)]} />
      </View>
    </Row>
  );
}
