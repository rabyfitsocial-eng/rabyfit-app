/** Verlauf der Basis-Werte für die Diagramme: ein Wert je Tag, zusammengefasst nach Woche, Monat oder Jahr. */
import { shiftDay, total, type DiaryEntry } from './nutrition';
import { localDay, readinessScore, type CheckIn } from './readiness';
import { periodOf, totalOn, type SleepEntry, type SleepPeriod } from './sleep';
import type { WorkoutLog } from './types';

export const METRICS = ['form', 'sleep', 'training', 'kcal', 'water'] as const;
export type Metric = (typeof METRICS)[number];
/** So weit reichen Tagesform und Wasser zurück, damit die Jahresansicht voll ist */
export const TREND_DAYS = 400;

/** Heutiger Stand und die abgeschlossenen Tage davor (ml je Tag) */
export type WaterToday = { date: string; ml: number };
export type WaterDays = Record<string, number>;

/** Trinkmenge ändern. Der letzte Tag wandert beim ersten Eintrag eines neuen Tages in den Verlauf. */
export function addWaterTo(water: WaterToday, days: WaterDays, ml: number, today: string): { water: WaterToday; days: WaterDays } {
  if (water.date === today) return { water: { date: today, ml: Math.max(0, water.ml + ml) }, days };
  const oldest = shiftDay(today, -TREND_DAYS);
  const next = water.date && water.ml > 0 ? { ...days, [water.date]: water.ml } : days;
  return { water: { date: today, ml: Math.max(0, ml) }, days: Object.fromEntries(Object.entries(next).filter(([d]) => d >= oldest)) };
}

export type TrendData = { checkins: CheckIn[]; sleep: SleepEntry[]; logs: WorkoutLog[]; diary: DiaryEntry[]; water: WaterToday; waterDays: WaterDays };

/** Ein Wert je Tag mit Eintrag. Tage ohne Eintrag fehlen, sie zählen nicht als 0. */
export function dailyValues(metric: Metric, d: TrendData): Map<string, number> {
  const out = new Map<string, number>();
  if (metric === 'form') for (const c of d.checkins) out.set(c.date, readinessScore(c));
  if (metric === 'sleep') for (const e of d.sleep) if (e.kind === 'main') out.set(e.day, totalOn(d.sleep, e.day).total);
  if (metric === 'training')
    for (const l of d.logs) {
      const day = localDay(new Date(l.date));
      out.set(day, (out.get(day) ?? 0) + l.durationMin);
    }
  if (metric === 'kcal') for (const e of d.diary) out.set(e.date, (out.get(e.date) ?? 0) + total([e]).kcal);
  if (metric === 'water') {
    for (const [day, ml] of Object.entries(d.waterDays)) if (ml > 0) out.set(day, ml);
    if (d.water.ml > 0) out.set(d.water.date, d.water.ml);
  }
  return out;
}

export type TrendBucket = { start: string; value: number; days: number };
export type Trend = { start: string; end: string; buckets: TrendBucket[]; days: number; /** Training: Summe. Alles andere: Durchschnitt der Tage mit Eintrag. */ value: number | null };

export function trendOf(metric: Metric, values: Map<string, number>, period: SleepPeriod, day: string): Trend {
  const { start, end } = periodOf(period, day);
  const combine = (list: number[]) => {
    const sum = list.reduce((a, b) => a + b, 0);
    return list.length ? (metric === 'training' ? sum : sum / list.length) : 0;
  };
  const inside = [...values].filter(([d]) => d >= start && d <= end);
  const buckets: TrendBucket[] = [];
  if (period === 'year')
    for (let m = 1; m <= 12; m++) {
      const month = `${start.slice(0, 4)}-${String(m).padStart(2, '0')}`;
      const list = inside.filter(([d]) => d.startsWith(month)).map(([, v]) => v);
      buckets.push({ start: `${month}-01`, value: combine(list), days: list.length });
    }
  else for (let d = start; d <= end; d = shiftDay(d, 1)) buckets.push({ start: d, value: values.get(d) ?? 0, days: values.has(d) ? 1 : 0 });
  return { start, end, buckets, days: inside.length, value: inside.length ? combine(inside.map(([, v]) => v)) : null };
}
