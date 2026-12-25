/**
 * Schlaftagebuch: reine Rechenlogik ohne React, damit sie testbar bleibt.
 * Alles sind eigene Angaben. Die App bewertet die Schlafdauer nicht und stellt keine Diagnose.
 */
import { shiftDay, weekStartOf } from './nutrition';
import type { CheckIn } from './readiness';

/** main = Hauptschlaf (auch tagsüber nach der Nachtschicht), nap = Mittagsschlaf, extra = weitere Phase */
export type SleepKind = 'main' | 'nap' | 'extra';
/** Woher der Eintrag kommt. Zurzeit gibt es nur `manual`, der Rest ist für später vorbereitet (sleepSources.ts). */
export type SleepSource = 'manual' | 'appleHealth' | 'healthConnect' | 'wearable';
/** 1 = sehr schlecht, 5 = sehr gut. Gleiche Skala wie „Schlaf“ in der Tagesform. */
export type SleepQuality = 1 | 2 | 3 | 4 | 5;

export type SleepEntry = {
  id: string;
  /** Tag des Aufwachens (YYYY-MM-DD, Ortszeit). Dorthin zählt der Schlaf. */
  day: string;
  kind: SleepKind;
  /** Uhrzeiten HH:MM. Fehlen, wenn nur die Dauer eingetragen wurde. */
  from?: string;
  to?: string;
  /** Geschlafene Minuten, Wachzeit schon abgezogen */
  minutes: number;
  /** Wach gelegene Minuten (nur mit Uhrzeiten) */
  awakeMin?: number;
  /** Wie oft wach geworden */
  wakeups?: number;
  quality?: SleepQuality;
  source: SleepSource;
};

export type SleepState = {
  entries: SleepEntry[];
  /** Eigene Einwilligung für Schlafdaten (ISO) */
  consentAt?: string;
};

export const emptySleep: SleepState = { entries: [] };
export const QUALITIES: readonly SleepQuality[] = [5, 4, 3, 2, 1];
export const KINDS: readonly SleepKind[] = ['main', 'nap', 'extra'];
/** So weit reicht der Verlauf zurück: gut ein Jahr, damit die Jahresansicht voll ist */
export const SLEEP_DAYS = 400;
const DAY_MIN = 24 * 60;

// ---------- Uhrzeiten ----------
/** Liest „23:30“, „2330“, „7.15“ oder „7“. null = keine gültige Uhrzeit. */
export function parseClock(text: string): string | null {
  const s = text.trim();
  const m = /^(\d{1,2})[:.,](\d{2})$/.exec(s) ?? /^(\d{1,2})(\d{2})?$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? clock(h * 60 + min) : null;
}

const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const clockMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Uhrzeit verschieben, läuft über Mitternacht weiter */
export const shiftClock = (t: string, by: number) => clock((((clockMin(t) + by) % DAY_MIN) + DAY_MIN) % DAY_MIN);

const at = (day: string, t: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, Number(t.slice(0, 2)), Number(t.slice(3, 5)));
};

/** Echte Zeitpunkte. Liegt die Einschlafzeit nicht vor der Aufwachzeit, war sie am Vortag. */
export function span(day: string, from: string, to: string): { start: Date; end: Date } {
  return { start: at(from < to ? day : shiftDay(day, -1), from), end: at(day, to) };
}

/** Minuten zwischen Einschlafen und Aufwachen. Rechnet mit echten Zeitpunkten, also auch bei Zeitumstellung richtig. */
export function minutesBetween(day: string, from: string, to: string): number {
  if (from === to) return 0;
  const { start, end } = span(day, from, to);
  return Math.round((end.getTime() - start.getTime()) / 60000);
}

// ---------- Eintragen ----------
export type SleepError = 'zero' | 'awakeTooLong' | 'future' | 'overlap' | 'tooMuch';

/** Prüft einen Eintrag gegen die übrigen. null = in Ordnung. */
export function checkEntry(e: SleepEntry, all: SleepEntry[], now = new Date()): SleepError | null {
  if (e.from && e.to) {
    const gross = minutesBetween(e.day, e.from, e.to);
    if (gross <= 0) return 'zero';
    if ((e.awakeMin ?? 0) >= gross) return 'awakeTooLong';
    if (span(e.day, e.from, e.to).end > now) return 'future';
  }
  if (e.minutes <= 0) return 'zero';
  const others = all.filter((x) => x.id !== e.id);
  if (others.some((x) => overlaps(x, e))) return 'overlap';
  const sameDay = others.filter((x) => x.day === e.day).reduce((n, x) => n + x.minutes, 0);
  return sameDay + e.minutes > DAY_MIN ? 'tooMuch' : null;
}

export function overlaps(a: SleepEntry, b: SleepEntry): boolean {
  if (!a.from || !a.to || !b.from || !b.to) return false;
  const x = span(a.day, a.from, a.to);
  const y = span(b.day, b.from, b.to);
  return x.start < y.end && y.start < x.end;
}

export const entriesOn = (all: SleepEntry[], day: string) =>
  all.filter((e) => e.day === day).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.from ?? '').localeCompare(b.from ?? ''));

export const mainOn = (all: SleepEntry[], day: string) => all.find((e) => e.day === day && e.kind === 'main');

/** Einfügen oder (gleiche id) ändern. Je Tag gibt es höchstens einen Hauptschlaf, ein zweiter wird zur weiteren Phase. */
export function putSleep(all: SleepEntry[], entry: SleepEntry, today: string): SleepEntry[] {
  const rest = all.filter((e) => e.id !== entry.id);
  const e = entry.kind === 'main' && mainOn(rest, entry.day) ? { ...entry, kind: 'extra' as const } : entry;
  const oldest = shiftDay(today, -SLEEP_DAYS);
  return [e, ...rest].filter((x) => x.day >= oldest).sort((a, b) => b.day.localeCompare(a.day));
}

// ---------- Auswerten ----------
export type SleepTotal = { main: number; extra: number; total: number; hasMain: boolean };

export function totalOn(all: SleepEntry[], day: string): SleepTotal {
  const sum: SleepTotal = { main: 0, extra: 0, total: 0, hasMain: false };
  for (const e of all) {
    if (e.day !== day) continue;
    if (e.kind === 'main') {
      sum.main += e.minutes;
      sum.hasMain = true;
    } else sum.extra += e.minutes;
    sum.total += e.minutes;
  }
  return sum;
}

export type SleepPeriod = 'week' | 'month' | 'year';
export type SleepBucket = {
  /** Erster Tag */
  start: string;
  /** Minuten pro Tag. In der Jahresansicht der Durchschnitt des Monats. */
  main: number;
  extra: number;
  /** Tage, die in den Durchschnitt zählen */
  days: number;
};
export type SleepSummary = { start: string; end: string; buckets: SleepBucket[]; average: number | null; days: number; quality: number | null };

const iso = (y: number, m: number, d: number) => shiftDay(`${y}-${m + 1}-${d}`, 0);

/** Erster und letzter Tag des Zeitraums, in dem `day` liegt */
export function periodOf(period: SleepPeriod, day: string): { start: string; end: string } {
  const [y, m] = day.split('-').map(Number);
  if (period === 'week') {
    const start = weekStartOf(day);
    return { start, end: shiftDay(start, 6) };
  }
  return period === 'month' ? { start: iso(y, m - 1, 1), end: iso(y, m, 0) } : { start: iso(y, 0, 1), end: iso(y, 11, 31) };
}

/** Durchschnitt pro Tag, nur aus Tagen mit Hauptschlaf. Ein einzelner Mittagsschlaf würde ihn sonst verfälschen. */
export function summarizeSleep(all: SleepEntry[], period: SleepPeriod, day: string): SleepSummary {
  const { start, end } = periodOf(period, day);
  const daily: (SleepTotal & { day: string })[] = [];
  for (let d = start; d <= end; d = shiftDay(d, 1)) daily.push({ day: d, ...totalOn(all, d) });
  const counted = daily.filter((d) => d.hasMain);
  const mean = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);
  const buckets: SleepBucket[] =
    period === 'year'
      ? Array.from({ length: 12 }, (_, i) => {
          const month = `${start.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`;
          const list = counted.filter((d) => d.day.startsWith(month));
          return { start: `${month}-01`, main: mean(list.map((d) => d.main)), extra: mean(list.map((d) => d.extra)), days: list.length };
        })
      : daily.map((d) => ({ start: d.day, main: d.main, extra: d.extra, days: d.hasMain ? 1 : 0 }));
  const rated = all.filter((e) => e.kind === 'main' && e.quality && e.day >= start && e.day <= end);
  return {
    start,
    end,
    buckets,
    average: counted.length ? mean(counted.map((d) => d.total)) : null,
    days: counted.length,
    quality: rated.length ? rated.reduce((n, e) => n + e.quality!, 0) / rated.length : null,
  };
}

// ---------- Tagesform ----------
/** VORLÄUFIG, wartet auf Ramys fachliche Freigabe */
export const SLEEP_RULE = {
  /** Ab so vielen Minuten unter dem eigenen Üblichen gilt der Schlaf als deutlich kürzer */
  shorterBy: 90,
  /** So viele Tage mit Hauptschlaf braucht der Vergleich */
  minDays: 5,
  /** Aus so vielen Tagen davor */
  window: 28,
} as const;

/** Heutiger Schlaf im Vergleich zum eigenen Üblichen (Median). Bewusst kein Normwert. null = noch kein Vergleich möglich. */
export function sleepVsUsual(all: SleepEntry[], today: string): { total: number; usual: number; diff: number; short: boolean } | null {
  const now = totalOn(all, today);
  if (!now.hasMain) return null;
  const before: number[] = [];
  for (let i = 1; i <= SLEEP_RULE.window; i++) {
    const d = totalOn(all, shiftDay(today, -i));
    if (d.hasMain) before.push(d.total);
  }
  if (before.length < SLEEP_RULE.minDays) return null;
  before.sort((a, b) => a - b);
  const mid = before.length / 2;
  const usual = Math.round(before.length % 2 ? before[Math.floor(mid)] : (before[mid - 1] + before[mid]) / 2);
  const diff = now.total - usual;
  return { total: now.total, usual, diff, short: diff <= -SLEEP_RULE.shorterBy };
}

/** Schlafqualität und „Schlaf“ in der Tagesform sind dieselbe Frage. Eine neue Antwort gilt an beiden Stellen. */
export const qualityToCheckIns = (checkins: CheckIn[], e: SleepEntry): CheckIn[] =>
  e.kind === 'main' && e.quality ? checkins.map((c) => (c.date === e.day ? { ...c, sleep: e.quality! } : c)) : checkins;

export const checkInToQuality = (all: SleepEntry[], c: CheckIn): SleepEntry[] =>
  all.map((e) => (e.kind === 'main' && e.day === c.date ? { ...e, quality: c.sleep as SleepQuality } : e));

/** „7 h 25 min“ */
export function formatSleep(minutes: number): string {
  const n = Math.round(minutes);
  const h = Math.floor(n / 60);
  const m = n % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}
