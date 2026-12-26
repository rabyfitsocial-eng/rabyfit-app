import { useLocalSearchParams } from 'expo-router';

import { LogList } from '@/components/LogList';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/ui';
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
  const sets = log.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  return (
    <Sheet
      title={plan?.days.find((d) => d.id === log.dayId)?.title[lang] ?? t('tabs.training')}
      text={`${new Date(log.date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}, ${log.durationMin} ${t('common.min')}, ${t('today.sets', { n: sets })}`}
    >
      <LogList log={log} />
    </Sheet>
  );
}
