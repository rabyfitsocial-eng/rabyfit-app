import { View } from 'react-native';

import { ExerciseThumb } from '@/components/kit';
import { Row } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import type { WorkoutLog } from '@/lib/types';
import { useApp } from '@/state/AppState';

/** Übungen und Sätze eines erledigten Trainings */
export function LogList({ log }: { log: WorkoutLog }) {
  const { lang } = useApp();
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  return (
    <View>
      {log.exercises.map((e, i) => {
        const sets = e.sets.filter((s) => s.done);
        const ex = exerciseById(e.exerciseId);
        if (!sets.length) return null;
        return (
          <Row
            key={i}
            lead={<ExerciseThumb id={e.exerciseId} raised />}
            title={ex?.name[lang] ?? e.exerciseId}
            hint={sets.map((s) => `${s.reps}${ex?.timed ? ' s' : ''}${s.weight > 0 ? ` × ${s.weight.toLocaleString(locale)} kg` : ''}`).join(' · ')}
          />
        );
      })}
    </View>
  );
}
