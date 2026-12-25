import { useCallback, useMemo } from 'react';

import { targetsFor, WATER_ML } from '@/lib/nutrition';
import { formatSleep } from '@/lib/sleep';
import { dailyValues, type Metric } from '@/lib/trends';
import { useApp } from '@/state/AppState';

/** Tageswerte, Anzeige und Ziel eines Basis-Werts */
export function useTrend(metric: Metric) {
  const { lang, profile, checkins, sleep, logs, nutrition, water, waterDays } = useApp();
  const values = useMemo(
    () => dailyValues(metric, { checkins, sleep: sleep.entries, logs, diary: nutrition.diary, water, waterDays }),
    [metric, checkins, sleep.entries, logs, nutrition.diary, water, waterDays],
  );
  const format = useCallback(
    (n: number) => {
      const num = (x: number, digits = 0) => x.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: digits });
      if (metric === 'sleep' || metric === 'training') return formatSleep(n);
      return metric === 'kcal' ? `${num(n)} kcal` : metric === 'water' ? `${num(n / 1000, 2)} l` : num(n);
    },
    [lang, metric],
  );
  const goal = metric === 'kcal' ? targetsFor(profile, nutrition.goal)?.kcal : metric === 'water' ? WATER_ML : undefined;
  return { values, format, goal, /** Tagesform hat eine feste Skala */ max: metric === 'form' ? 100 : undefined };
}
