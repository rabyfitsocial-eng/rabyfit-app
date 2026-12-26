/**
 * Vorbereitung für Apple Health, Health Connect und Wearables. Noch ist keine Quelle angeschlossen:
 * Dafür braucht es eine eigene App-Version (nicht Expo Go) und Ramys Freigabe.
 *
 * Eine neue Quelle liefert nur `SleepSample`s. Zusammenfassen, Tage zuordnen und
 * Vorrang für eigene Einträge erledigt diese Datei für alle Quellen gleich.
 */
import { localDay } from './readiness';
import { overlaps, type SleepEntry, type SleepSource } from './sleep';

export type SleepSample = {
  /** ISO-Zeitpunkte */
  start: string;
  end: string;
  /**
   * Apple Health: asleepCore/Deep/REM/Unspecified → asleep, awake → awake, inBed → inBed.
   * Health Connect: LIGHT/DEEP/REM/SLEEPING → asleep, AWAKE → awake, AWAKE_IN_BED → awake.
   */
  stage: 'asleep' | 'awake' | 'inBed';
};

export interface SleepProvider {
  id: Exclude<SleepSource, 'manual'>;
  /** Gibt es die Quelle auf diesem Gerät? */
  isAvailable(): Promise<boolean>;
  /** Fragt nur nach Lesezugriff auf Schlaf */
  requestAccess(): Promise<boolean>;
  read(from: Date, to: Date): Promise<SleepSample[]>;
}

/** Angeschlossene Quellen */
export const SLEEP_PROVIDERS: readonly SleepProvider[] = [];

type Range = [start: number, end: number];

/** Vereinigt Zeiträume. Uhr und Handy melden oft dieselbe Nacht doppelt. */
function union(ranges: Range[], gap = 0): Range[] {
  const out: Range[] = [];
  for (const [s, e] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && s <= last[1] + gap) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

const MIN = 60000;
/** Längere Pausen trennen zwei Schlafphasen (technischer Startwert) */
const SESSION_GAP = 60 * MIN;
const hhmm = (ms: number) => new Date(ms).toTimeString().slice(0, 5);
const sum = (r: Range[]) => r.reduce((n, [s, e]) => n + e - s, 0);

/** Macht aus Messwerten Tagebuch-Einträge. Die längste Phase eines Tages ist der Hauptschlaf. */
export function entriesFromSamples(samples: SleepSample[], source: SleepProvider['id']): SleepEntry[] {
  const of = (stage: SleepSample['stage']): Range[] =>
    samples
      .filter((x) => x.stage === stage)
      .map((x): Range => [Date.parse(x.start), Date.parse(x.end)])
      .filter(([s, e]) => e > s);
  const measured = of('asleep');
  // Manche Geräte kennen nur „im Bett“
  const asleep = union(measured.length ? measured : of('inBed'));
  const entries = union(asleep, SESSION_GAP).map(([start, end]): SleepEntry => {
    const inside = asleep.filter(([s, e]) => s >= start && e <= end);
    const minutes = Math.round(sum(inside) / MIN);
    const awakeMin = Math.max(0, Math.round((end - start) / MIN) - minutes);
    return {
      id: `${source}-${start}`,
      day: localDay(new Date(end)),
      kind: 'nap',
      from: hhmm(start),
      to: hhmm(end),
      minutes,
      ...(awakeMin ? { awakeMin, wakeups: inside.length - 1 } : {}),
      source,
    };
  });
  for (const day of new Set(entries.map((e) => e.day))) {
    const longest = entries.filter((e) => e.day === day).reduce((a, b) => (b.minutes > a.minutes ? b : a));
    longest.kind = 'main';
  }
  return entries.filter((e) => e.minutes > 0);
}

/** Fügt gemessene Einträge ein. Eigene Einträge haben immer Vorrang, eine schon vergebene Schlafqualität bleibt erhalten. */
export function mergeImported(all: SleepEntry[], imported: SleepEntry[]): SleepEntry[] {
  const replaced = (e: SleepEntry) => e.source !== 'manual' && imported.some((i) => i.source === e.source && i.day === e.day);
  const kept = all.filter((e) => !replaced(e));
  const old = all.filter(replaced);
  const fresh = imported
    .filter((i) => !kept.some((k) => overlaps(k, i) || (k.kind === 'main' && i.kind === 'main' && k.day === i.day)))
    .map((i) => {
      const quality = old.find((o) => o.day === i.day && o.kind === i.kind)?.quality;
      return quality ? { ...i, quality } : i;
    });
  return [...kept, ...fresh].sort((a, b) => b.day.localeCompare(a.day));
}
