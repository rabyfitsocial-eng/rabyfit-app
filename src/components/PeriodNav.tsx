import { View } from 'react-native';

import { IconButton, T } from '@/components/ui';
import { shiftDay } from '@/lib/nutrition';
import { periodOf, type SleepPeriod } from '@/lib/sleep';
import { todayKey, useApp } from '@/state/AppState';

/** Datum im Format der App-Sprache */
export function useDayFormat() {
  const { lang } = useApp();
  return (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', o);
}

/** Beschriftung unter einem Balken. Im Monat nur jeder 7. Tag, sonst wird es zu eng. */
export function useBarLabel(period: SleepPeriod) {
  const fmt = useDayFormat();
  return (start: string) => {
    const n = Number(start.slice(8));
    return period === 'week' ? fmt(start, { weekday: 'short' }).replace('.', '').slice(0, 2) : period === 'year' ? fmt(start, { month: 'narrow' }) : n % 7 === 1 ? String(n) : '';
  };
}

/** Zeitraum mit Pfeilen zum Blättern, bis zum ältesten Eintrag zurück */
export function PeriodNav({ period, start, end, oldest, onMove }: { period: SleepPeriod; start: string; end: string; oldest: string; onMove: (day: string) => void }) {
  const { t } = useApp();
  const fmt = useDayFormat();
  const current = periodOf(period, todayKey()).start === start;
  const name =
    period === 'week'
      ? current
        ? t('sleep.thisWeek')
        : `${fmt(start, { day: 'numeric', month: 'short' })} – ${fmt(end, { day: 'numeric', month: 'short' })}`
      : period === 'month'
        ? fmt(start, { month: 'long', year: 'numeric' })
        : start.slice(0, 4);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      {start > oldest ? <IconButton icon="chevron-back" label={t('sleep.prev')} onPress={() => onMove(shiftDay(start, -1))} /> : <View style={{ width: 22 }} />}
      <T variant="h3">{name}</T>
      {current ? <View style={{ width: 22 }} /> : <IconButton icon="chevron-forward" label={t('sleep.next')} onPress={() => onMove(shiftDay(end, 1))} />}
    </View>
  );
}
