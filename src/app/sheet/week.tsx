import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { LogList } from '@/components/LogList';
import { closeSheet, Sheet } from '@/components/Sheet';
import { Row, T } from '@/components/ui';
import { WeekStrip, type DayMark } from '@/components/WeekStrip';
import { ThumbRow } from '@/components/WorkoutBand';
import { isPlannedDay, logsOn, sessionOn } from '@/lib/schedule';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Deine Woche: was erledigt ist und was kommt, Tag für Tag */
export default function WeekSheet() {
  const { t, lang, plan, logs } = useApp();
  const today = todayKey();
  const [date, setDate] = useState(today);
  const mark = useCallback((d: string): DayMark => (logsOn(logs, d).length ? 'done' : isPlannedDay(plan, logs, d, today) ? 'planned' : undefined), [logs, plan, today]);
  const done = logsOn(logs, date);
  const next = plan && !done.length ? sessionOn(plan, logs, date, today) : null;
  return (
    <Sheet title={t('today.yourWeek')}>
      <WeekStrip ahead value={date} onChange={setDate} mark={mark} />
      {done.map((log) => (
        <View key={log.id} style={{ gap: spacing.xs }}>
          <T variant="h2">{plan?.days.find((d) => d.id === log.dayId)?.title[lang] ?? t('tabs.training')}</T>
          <T variant="small" muted>
            {`${t('today.doneLabel')}, ${t('today.minutes', { n: log.durationMin })}`}
          </T>
          <LogList log={log} />
        </View>
      ))}
      {next && (
        <View style={{ gap: spacing.sm }}>
          <T variant="h2">{next.title[lang]}</T>
          <T variant="small" muted>
            {`${t('today.planned')}, ${t('today.minutes', { n: next.minutes })}. ${t('today.plannedHint')}`}
          </T>
          <ThumbRow ids={next.exercises.map((e) => e.exerciseId)} />
        </View>
      )}
      {!done.length && !next && (
        <T muted style={{ paddingVertical: spacing.md }}>
          {t(date < today ? 'today.noWorkout' : 'today.restDay')}
        </T>
      )}
      <Row
        icon="progress"
        title={t('progress.title')}
        onPress={() => {
          closeSheet();
          router.navigate('/progress');
        }}
      />
    </Sheet>
  );
}
