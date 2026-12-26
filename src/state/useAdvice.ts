import { useCallback } from 'react';

import { adviceToday, type CheckIn } from '@/lib/readiness';
import { sleepVsUsual } from '@/lib/sleep';
import { loadTrend } from '@/lib/training';
import { useApp } from '@/state/AppState';

/** Empfehlung zur Tagesform mit Schlaf und Trainingsbelastung. Startseite, Recovery und Eingabe zeigen so immer dasselbe. */
export function useAdvice() {
  const { logs, sleep } = useApp();
  return useCallback(
    (c: CheckIn) => adviceToday(c, { shortSleep: !!sleepVsUsual(sleep.entries, c.date)?.short, loadJump: loadTrend(logs).jump }),
    [logs, sleep.entries],
  );
}
