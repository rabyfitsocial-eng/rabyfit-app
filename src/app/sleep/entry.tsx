import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ClockField } from '@/components/ClockField';
import { Segmented } from '@/components/kit';
import { Field } from '@/components/NumberField';
import { Button, Chip, Fold, IconButton, Option, Screen, T } from '@/components/ui';
import { haptic } from '@/lib/haptic';
import { shiftDay } from '@/lib/nutrition';
import { checkEntry, formatSleep, KINDS, mainOn, minutesBetween, parseClock, QUALITIES, SLEEP_DAYS, span, type SleepEntry, type SleepKind, type SleepQuality } from '@/lib/sleep';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

type Mode = 'times' | 'duration';
/** Ab hier fragen wir nach, ob die Uhrzeiten stimmen. Verhindert nichts. */
const CHECK_FROM = 14 * 60;
const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : s.trim() ? NaN : 0);

const leave = () => (router.canGoBack() ? router.back() : router.replace('/recovery'));

/** Schlaf eintragen oder ändern: mit Uhrzeiten oder nur als Dauer */
export default function SleepEntryPage() {
  const { t, lang, colors, profile, sleep, saveSleep, removeSleep } = useApp();
  const params = useLocalSearchParams<{ id?: string; day?: string }>();
  const today = todayKey();
  // Beim Öffnen einmal festhalten: nach dem Löschen gibt es den Eintrag nicht mehr
  const [old] = useState(() => sleep.entries.find((e) => e.id === params.id));
  const [id] = useState(() => old?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const [day, setDay] = useState(() => old?.day ?? (params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) && params.day <= today ? params.day : today));
  const [picked, setKind] = useState<SleepKind | undefined>(old?.kind);
  const [mode, setMode] = useState<Mode>(old && !old.from ? 'duration' : 'times');
  const [from, setFrom] = useState(old?.from ?? '');
  const [to, setTo] = useState(old?.to ?? '');
  const [hours, setHours] = useState(old && !old.from ? String(Math.floor(old.minutes / 60)) : '');
  const [mins, setMins] = useState(old && !old.from ? String(old.minutes % 60) : '');
  const [wakeups, setWakeups] = useState(old?.wakeups ? String(old.wakeups) : '');
  const [awake, setAwake] = useState(old?.awakeMin ? String(old.awakeMin) : '');
  const [quality, setQuality] = useState<SleepQuality | undefined>(old?.quality);
  const [consent, setConsent] = useState(false);

  // Je Tag ein Hauptschlaf. Gibt es ihn schon, bleiben Mittagsschlaf und weitere Phase.
  const main = mainOn(sleep.entries, day);
  const kinds = KINDS.filter((k) => k !== 'main' || !main || main.id === id);
  const kind = picked && kinds.includes(picked) ? picked : kinds[0];
  const last = sleep.entries.find((e) => e.kind === kind && e.from && e.to && e.id !== id);
  const suggested = kind === 'main' ? ['23:00', '07:00'] : ['13:00', '13:30'];

  const a = parseClock(from);
  const b = parseClock(to);
  const awakeMin = kind === 'nap' || mode === 'duration' ? 0 : whole(awake);
  const wakes = kind === 'nap' ? 0 : whole(wakeups);
  const h = whole(hours);
  const m = whole(mins);
  const numbersOk = !Number.isNaN(awakeMin) && !Number.isNaN(wakes) && (mode === 'times' || (h <= 24 && m < 60));
  const filled = mode === 'times' ? !!a && !!b : !!(hours || mins);
  const gross = a && b ? minutesBetween(day, a, b) : 0;
  const entry: SleepEntry | null =
    filled && numbersOk
      ? {
          id,
          day,
          kind,
          ...(mode === 'times' ? { from: a!, to: b!, minutes: gross - awakeMin } : { minutes: h * 60 + m }),
          ...(awakeMin ? { awakeMin } : {}),
          ...(wakes ? { wakeups: wakes } : {}),
          ...(quality ? { quality } : {}),
          source: 'manual',
        }
      : null;
  const problem = entry ? checkEntry(entry, sleep.entries) : null;
  // Uhrzeit erst bemängeln, wenn sie fertig getippt aussieht
  const badClock = mode === 'times' && [from, to].some((s) => s.length >= 4 && !parseClock(s));
  const error = problem ? t(`sleep.error.${problem}`) : badClock || (filled && !numbersOk) ? t('sleep.error.number') : null;
  const needsConsent = !sleep.consentAt;
  const ok = !!entry && !problem && (!needsConsent || consent);

  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const date = new Date(`${day}T12:00:00`).toLocaleDateString(locale, { weekday: day === today ? undefined : 'short', day: 'numeric', month: 'long' });
  const moment = (d: Date) => d.toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const range = a && b && gross > 0 ? span(day, a, b) : null;

  return (
    <Screen title={t(old ? 'sleep.editTitle' : 'sleep.add')} showHeaderActions={false} onBack={leave}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {day > shiftDay(today, -SLEEP_DAYS) ? <IconButton icon="chevron-back" label={t('sleep.dayBefore')} onPress={() => setDay(shiftDay(day, -1))} /> : <View style={{ width: 22 }} />}
          <View style={{ alignItems: 'center' }}>
            <T variant="h3">{day === today ? `${t('sleep.today')}, ${date}` : date}</T>
            <T variant="label" muted>
              {t('sleep.wakeDay')}
            </T>
          </View>
          {day < today ? <IconButton icon="chevron-forward" label={t('sleep.dayAfter')} onPress={() => setDay(shiftDay(day, 1))} /> : <View style={{ width: 22 }} />}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {kinds.map((k) => (
            <Chip key={k} label={t(`sleep.kind.${k}`)} selected={k === kind} onPress={() => setKind(k)} />
          ))}
        </View>
        {profile?.lifestyle === 'shift' && (
          <T variant="small" muted>
            {t('sleep.shiftHint')}
          </T>
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <Segmented
          items={[
            { key: 'times' as Mode, label: t('sleep.times') },
            { key: 'duration' as Mode, label: t('sleep.durationOnly') },
          ]}
          value={mode}
          onChange={setMode}
        />
        {mode === 'times' ? (
          <View>
            <ClockField label={t('sleep.from')} value={from} suggestion={last?.from ?? suggested[0]} onChange={setFrom} />
            <ClockField label={t('sleep.to')} value={to} suggestion={last?.to ?? suggested[1]} onChange={setTo} />
          </View>
        ) : (
          <View>
            <Field label={t('sleep.hours')} value={hours} onChange={setHours} keyboard="number-pad" maxLength={2} />
            <Field label={t('sleep.minutes')} value={mins} onChange={setMins} keyboard="number-pad" maxLength={2} />
          </View>
        )}
        {error ? (
          <T variant="small" style={{ color: colors.danger }}>
            {error}
          </T>
        ) : entry ? (
          <View accessibilityLiveRegion="polite">
            <T variant="hero">{formatSleep(entry.minutes)}</T>
            {range && (
              <T variant="small" muted>
                {t('sleep.range', { from: moment(range.start), to: moment(range.end) })}
                {awakeMin ? `, ${t('sleep.awakeOff', { n: awakeMin })}` : ''}
              </T>
            )}
            {entry.minutes >= CHECK_FROM && (
              <T variant="small" muted>
                {t('sleep.reallyLong')}
              </T>
            )}
          </View>
        ) : null}
      </View>

      <View style={{ gap: spacing.md }}>
        <T variant="h3">{t('sleep.qualityQuestion')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {QUALITIES.map((q) => (
            <Chip key={q} label={t(`sleep.quality.${q}`)} selected={q === quality} onPress={() => setQuality(q === quality ? undefined : q)} />
          ))}
        </View>
      </View>

      {kind !== 'nap' && (
        <Fold title={t('sleep.awakeTitle')} value={wakes || awakeMin ? [wakes ? `${wakes}×` : '', awakeMin ? `${awakeMin} min` : ''].filter(Boolean).join(', ') : t('sleep.optional')}>
          <View>
            <Field label={t('sleep.wakeups')} value={wakeups} onChange={setWakeups} keyboard="number-pad" maxLength={2} />
            {mode === 'times' && <Field label={t('sleep.awakeMin')} hint={t('sleep.awakeHint')} value={awake} onChange={setAwake} keyboard="number-pad" maxLength={3} />}
          </View>
        </Fold>
      )}

      {needsConsent && <Option label={t('sleep.consent')} hint={t('sleep.consentHint')} role="checkbox" selected={consent} onPress={() => setConsent(!consent)} />}
      <Button
        title={t('sleep.save')}
        disabled={!ok}
        onPress={() => {
          if (!ok) return;
          saveSleep(entry);
          haptic.done();
          leave();
        }}
      />
      {old && (
        <Button
          title={t('sleep.remove')}
          variant="danger"
          onPress={() => {
            removeSleep(old.id);
            leave();
          }}
        />
      )}
    </Screen>
  );
}
