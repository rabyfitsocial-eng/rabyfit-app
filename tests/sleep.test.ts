// Zeitumstellung lässt sich nur mit fester Zeitzone prüfen. Muss vor dem ersten Datum stehen.
process.env.TZ = 'Europe/Berlin';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adviceToday } from '../src/lib/readiness';
import {
  checkEntry,
  checkInToQuality,
  formatSleep,
  minutesBetween,
  parseClock,
  periodOf,
  putSleep,
  qualityToCheckIns,
  shiftClock,
  sleepVsUsual,
  summarizeSleep,
  totalOn,
  type SleepEntry,
} from '../src/lib/sleep';
import { entriesFromSamples, mergeImported, type SleepSample } from '../src/lib/sleepSources';

const e = (day: string, minutes: number, p: Partial<SleepEntry> = {}): SleepEntry => ({ id: `${day}-${p.kind ?? 'main'}`, day, kind: 'main', minutes, source: 'manual', ...p });
const timed = (day: string, from: string, to: string, p: Partial<SleepEntry> = {}) => e(day, minutesBetween(day, from, to), { from, to, ...p });

test('Uhrzeiten lesen und verschieben', () => {
  for (const [text, want] of [['23:30', '23:30'], ['2330', '23:30'], ['730', '07:30'], ['7', '07:00'], ['7.15', '07:15'], ['0', '00:00'], ['24:00', null], ['12:60', null], ['', null], ['abc', null]] as const)
    assert.equal(parseClock(text), want, text);
  assert.equal(shiftClock('23:50', 15), '00:05');
  assert.equal(shiftClock('00:05', -15), '23:50');
});

test('Dauer: über Mitternacht, nach Mitternacht, tagsüber', () => {
  assert.equal(minutesBetween('2026-12-25', '23:15', '06:45'), 450);
  assert.equal(minutesBetween('2026-12-25', '00:30', '07:00'), 390);
  assert.equal(minutesBetween('2026-12-25', '08:00', '14:20'), 380, 'nach der Nachtschicht');
  assert.equal(minutesBetween('2026-01-01', '22:00', '06:00'), 480, 'Jahreswechsel');
  assert.equal(minutesBetween('2026-12-25', '07:00', '07:00'), 0);
});

test('Dauer: Zeitumstellung zählt die echte Zeit', () => {
  assert.equal(minutesBetween('2026-03-29', '23:00', '07:00'), 420, 'Sommerzeit: 1 Stunde weniger');
  assert.equal(minutesBetween('2026-10-25', '23:00', '07:00'), 540, 'Winterzeit: 1 Stunde mehr');
});

test('Eintrag prüfen', () => {
  const now = new Date(2026, 11, 25, 12);
  const night = timed('2026-12-25', '23:00', '07:00');
  assert.equal(checkEntry(night, [], now), null);
  assert.equal(checkEntry(night, [night], now), null, 'Ändern kollidiert nicht mit sich selbst');
  assert.equal(checkEntry(timed('2026-12-25', '07:00', '07:00'), [], now), 'zero');
  assert.equal(checkEntry({ ...night, awakeMin: 480 }, [], now), 'awakeTooLong');
  assert.equal(checkEntry(timed('2026-12-25', '11:00', '12:30', { kind: 'nap' }), [], now), 'future');
  assert.equal(checkEntry(timed('2026-12-25', '06:30', '08:00', { kind: 'nap' }), [night], now), 'overlap');
  assert.equal(checkEntry(timed('2026-12-24', '22:30', '23:30', { kind: 'extra' }), [night], now), 'overlap', 'auch am Vorabend');
  assert.equal(checkEntry(timed('2026-12-25', '07:00', '08:00', { kind: 'nap' }), [night], now), null, 'direkt danach ist erlaubt');
  assert.equal(checkEntry(e('2026-12-25', 1000, { kind: 'nap' }), [night], now), 'tooMuch');
});

test('Je Tag ein Hauptschlaf, Zusatzschlaf zählt zum Tageswert', () => {
  let all = putSleep([], e('2026-12-25', 300, { id: 'a' }), '2026-12-25');
  all = putSleep(all, e('2026-12-25', 60, { id: 'b' }), '2026-12-25');
  assert.deepEqual(all.map((x) => x.kind).sort(), ['extra', 'main']);
  assert.deepEqual(totalOn(all, '2026-12-25'), { main: 300, extra: 60, total: 360, hasMain: true });
  all = putSleep(all, e('2026-12-25', 330, { id: 'a' }), '2026-12-25');
  assert.equal(all.length, 2);
  assert.equal(totalOn(all, '2026-12-25').total, 390);
  assert.equal(putSleep([e('2024-01-01', 400)], e('2026-12-25', 1), '2026-12-25').length, 1, 'Altes fällt heraus');
});

test('Woche, Monat und Jahr: Durchschnitt nur aus Tagen mit Hauptschlaf', () => {
  const all = [
    e('2026-12-20', 999),
    e('2026-12-21', 420, { quality: 4 }),
    e('2026-12-21', 30, { kind: 'nap' }),
    e('2026-12-23', 480, { quality: 2 }),
    e('2026-12-24', 40, { kind: 'nap' }),
    e('2026-11-10', 360),
  ];
  const w = summarizeSleep(all, 'week', '2026-12-25');
  assert.deepEqual([w.start, w.end, w.buckets.length], ['2026-12-21', '2026-12-27', 7]);
  assert.equal(w.average, 465);
  assert.equal(w.days, 2);
  assert.equal(w.quality, 3);
  assert.deepEqual(w.buckets[0], { start: '2026-12-21', main: 420, extra: 30, days: 1 });
  const m = summarizeSleep(all, 'month', '2026-12-25');
  assert.equal(m.buckets.length, 31);
  assert.equal(m.average, Math.round((999 + 450 + 480) / 3));
  const y = summarizeSleep(all, 'year', '2026-12-25');
  assert.equal(y.buckets[10].main, 360);
  assert.equal(y.buckets[11].days, 3);
  assert.equal(y.buckets[0].days, 0);
  assert.equal(summarizeSleep([], 'week', '2026-12-25').average, null);
  assert.deepEqual(periodOf('month', '2028-02-10'), { start: '2028-02-01', end: '2028-02-29' });
});

test('Vergleich mit dem eigenen Üblichen, kein Normwert', () => {
  const past = ['20', '21', '22', '23', '24'].map((d) => e(`2026-12-${d}`, 360));
  assert.equal(sleepVsUsual([...past, e('2026-12-25', 330)], '2026-12-25')!.short, false, 'wer immer 6 Stunden schläft, gilt nicht als unausgeschlafen');
  assert.deepEqual(sleepVsUsual([...past, e('2026-12-25', 270)], '2026-12-25'), { total: 270, usual: 360, diff: -90, short: true });
  assert.equal(sleepVsUsual([...past, e('2026-12-25', 270), e('2026-12-25', 60, { kind: 'nap' })], '2026-12-25')!.short, false, 'Mittagsschlaf zählt mit');
  assert.equal(sleepVsUsual([...past.slice(1), e('2026-12-25', 100)], '2026-12-25'), null, 'zu wenige Tage');
  assert.equal(sleepVsUsual(past, '2026-12-25'), null);
});

test('Empfehlung: kurzer Schlaf allein ändert nichts', () => {
  const good = { form: 4, sleep: 4, muscles: 4, load: 4 };
  const short = { shortSleep: true, loadJump: false };
  assert.deepEqual(adviceToday(good, short), { advice: 'train' });
  assert.deepEqual(adviceToday({ ...good, form: 3 }, { shortSleep: false, loadJump: false }), { advice: 'train' });
  assert.deepEqual(adviceToday({ ...good, form: 3 }, short), { advice: 'trainLighter', reason: 'shortSleepAndForm' });
  assert.deepEqual(adviceToday({ ...good, load: 3 }, short), { advice: 'trainLighter', reason: 'shortSleepAndLoad' });
  assert.deepEqual(adviceToday(good, { shortSleep: true, loadJump: true }), { advice: 'trainLighter', reason: 'shortSleepAndLoad' });
  assert.deepEqual(adviceToday(good, { shortSleep: false, loadJump: true }), { advice: 'train' });
  // Schlaf verschärft nie bis zur Trainingspause und hebt keine Empfehlung auf
  assert.equal(adviceToday({ ...good, muscles: 2 }, short).advice, 'trainLighter');
  assert.equal(adviceToday({ ...good, form: 1 }, short).advice, 'recover');
});

test('Schlafqualität und Tagesform bleiben gleich', () => {
  const c = { date: '2026-12-25', form: 4, sleep: 4, muscles: 4, load: 4 };
  assert.equal(qualityToCheckIns([c], e('2026-12-25', 400, { quality: 2 }))[0].sleep, 2);
  assert.equal(qualityToCheckIns([c], e('2026-12-24', 400, { quality: 2 }))[0].sleep, 4);
  assert.equal(qualityToCheckIns([c], e('2026-12-25', 30, { quality: 2, kind: 'nap' }))[0].sleep, 4);
  assert.equal(checkInToQuality([e('2026-12-25', 400, { quality: 2 })], c)[0].quality, 4);
});

test('Anzeige der Dauer', () => {
  assert.deepEqual([445, 480, 25, 0].map(formatSleep), ['7 h 25 min', '8 h', '25 min', '0 min']);
});

test('Spätere Quellen: Messwerte werden zu Einträgen, eigene Angaben haben Vorrang', () => {
  const s = (start: string, end: string, stage: SleepSample['stage'] = 'asleep'): SleepSample => ({ start: `${start}:00+01:00`, end: `${end}:00+01:00`, stage });
  const samples = [
    s('2026-12-24T22:50', '2026-12-25T07:10', 'inBed'),
    s('2026-12-24T23:00', '2026-12-25T03:00'),
    s('2026-12-24T23:10', '2026-12-25T02:50'), // zweites Gerät, gleiche Nacht
    s('2026-12-25T03:00', '2026-12-25T03:20', 'awake'),
    s('2026-12-25T03:20', '2026-12-25T07:00'),
    s('2026-12-25T13:00', '2026-12-25T13:30'),
  ];
  const got = entriesFromSamples(samples, 'appleHealth');
  assert.deepEqual(got.map((x) => [x.day, x.kind, x.from, x.to, x.minutes, x.awakeMin, x.wakeups]), [
    ['2026-12-25', 'main', '23:00', '07:00', 460, 20, 1],
    ['2026-12-25', 'nap', '13:00', '13:30', 30, undefined, undefined],
  ]);
  const once = mergeImported([], got);
  const rated = once.map((x) => (x.kind === 'main' ? { ...x, quality: 5 as const } : x));
  const again = mergeImported(rated, got);
  assert.equal(again.length, 2, 'erneutes Lesen verdoppelt nichts');
  assert.equal(again.find((x) => x.kind === 'main')!.quality, 5);
  const own = e('2026-12-25', 400);
  assert.deepEqual(mergeImported([own], got).map((x) => [x.source, x.kind]), [['manual', 'main'], ['appleHealth', 'nap']]);
});
