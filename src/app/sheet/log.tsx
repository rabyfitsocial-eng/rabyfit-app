import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ExerciseThumb } from '@/components/kit';
import { Sheet } from '@/components/Sheet';
import { Row, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { useApp } from '@/state/AppState';

/** Ein erledigtes Training ansehen */
export default function LogSheet() {
  const { t, lang, logs, plan } = useApp();
  const { id } = useLocalSearchParams<{ id: string }>();
  const log = logs.find((l) => l.id === id);
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  if (!log)
    return (
      <Sheet>
        <T>{t('workout.notFound')}</T>
      </Sheet>
    );
  const exercises = log.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length);
  const sets = exercises.reduce((n, e) => n + e.sets.length, 0);
  return (
    <Sheet
      title={plan?.days.find((d) => d.id === log.dayId)?.title[lang] ?? t('tabs.training')}
      text={`${new Date(log.date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}, ${log.durationMin} ${t('common.min')}, ${t('today.sets', { n: sets })}`}
    >
      <View>
        {exercises.map((e) => {
          const ex = exerciseById(e.exerciseId);
          return (
            <Row
              key={e.exerciseId}
              lead={<ExerciseThumb id={e.exerciseId} raised />}
              title={ex?.name[lang] ?? e.exerciseId}
              hint={e.sets.map((s) => `${s.reps}${ex?.timed ? ' s' : ''}${s.weight > 0 ? ` × ${s.weight.toLocaleString(locale)} kg` : ''}`).join(' · ')}
            />
          );
        })}
      </View>
    </Sheet>
  );
}
