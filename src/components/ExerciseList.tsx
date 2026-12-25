import { router } from 'expo-router';
import { View } from 'react-native';

import { ExerciseThumb } from '@/components/kit';
import { Row } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { useApp } from '@/state/AppState';

/** Einfache Übungsliste. Antippen öffnet die Übungsseite. */
export function ExerciseList({ ids }: { ids: string[] }) {
  const { t, lang } = useApp();
  const items = ids.map(exerciseById).filter((e) => !!e);
  return (
    <View>
      {items.map((ex) => (
        <Row
          key={ex.id}
          lead={<ExerciseThumb id={ex.id} />}
          title={ex.name[lang]}
          hint={[
            ex.timed ? t('areas.timed') : t('areas.reps'),
            ex.perSide ? t('workout.perSide') : null,
            ex.needs.length ? null : t('areas.noEquipment'),
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.id } })}
        />
      ))}
    </View>
  );
}
