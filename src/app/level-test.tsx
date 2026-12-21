import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { MoveDemo } from '@/components/MoveDemo';
import { Button, Card, Option, Screen, T } from '@/components/ui';
import {
  bandFor,
  levelFrom,
  rate,
  REACH_CHOICES,
  REACH_VALUE,
  TEST_DEMO,
  TEST_KIND,
  TESTS,
  testsToSkip,
  type Rating,
  type TestId,
  type TestResult,
} from '@/lib/levelTest';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

type Phase = { kind: 'intro' } | { kind: 'test'; index: number } | { kind: 'result' };

export default function LevelTest() {
  const { t, colors, profile, saveLevelTest } = useApp();
  const skipped = useMemo(() => testsToSkip(profile?.health), [profile]);
  const todo = TESTS.filter((x) => !skipped.includes(x));
  const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
  const [values, setValues] = useState<Partial<Record<TestId, number>>>({});
  const [userSkipped, setUserSkipped] = useState<TestId[]>([]);
  const [saved, setSaved] = useState(false);

  if (!profile) return null;
  const age = profile.ageGroup;
  const sex = profile.sex;

  const results: TestResult[] = todo
    .filter((id) => values[id] !== undefined && !userSkipped.includes(id))
    .map((id) => ({ id, value: values[id]!, rating: rate(id, values[id]!, age, sex) }));
  const level = levelFrom(results);

  const go = (index: number) => setPhase(index >= todo.length ? { kind: 'result' } : { kind: 'test', index });

  if (phase.kind === 'intro') {
    const allBlocked = todo.length === 0;
    return (
      <Screen onBack={() => router.back()} showHeaderActions={false} eyebrow={t('levelTest.eyebrow')} title={t('levelTest.title')}>
        <T muted>{t('levelTest.intro')}</T>
        <Card style={{ gap: spacing.sm }}>
          {TESTS.map((id, i) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: skipped.includes(id) ? 0.45 : 1 }}>
              <T variant="numberSm" accent style={{ width: 24 }}>
                {i + 1}
              </T>
              <T style={{ flex: 1 }}>{t(`levelTest.tests.${id}.name`)}</T>
              {skipped.includes(id) && (
                <T variant="label" faint>
                  {t('levelTest.notNow')}
                </T>
              )}
            </View>
          ))}
        </Card>
        {skipped.length > 0 && (
          <T variant="small" muted>
            {allBlocked ? t('levelTest.blockedRedFlag') : t('levelTest.skippedHealth')}
          </T>
        )}
        <Card style={{ gap: spacing.sm, backgroundColor: colors.fitnessSoft }}>
          <T variant="h3">{t('levelTest.safetyTitle')}</T>
          <T variant="small">{t('levelTest.safety')}</T>
        </Card>
        {!allBlocked && <Button title={t('levelTest.start')} icon="arrow-forward" onPress={() => go(0)} />}
      </Screen>
    );
  }

  if (phase.kind === 'test') {
    const id = todo[phase.index];
    const kind = TEST_KIND[id];
    const demo = TEST_DEMO[id];
    const value = values[id];
    const setValue = (v: number | undefined) => {
      // Einbeinstand höchstens 60 s; ein eingetragener Wert hebt „übersprungen“ wieder auf
      const clean = v !== undefined && id === 'singleLeg' ? Math.min(60, v) : v;
      setValues((p) => ({ ...p, [id]: clean }));
      setUserSkipped((p) => p.filter((x) => x !== id));
    };
    const next = () => go(phase.index + 1);
    return (
      <Screen
        onBack={() => (phase.index === 0 ? setPhase({ kind: 'intro' }) : go(phase.index - 1))}
        showHeaderActions={false}
        eyebrow={t('levelTest.stepOf', { n: phase.index + 1, total: todo.length })}
        title={t(`levelTest.tests.${id}.name`)}
      >
        {demo && (
          <Card style={{ alignItems: 'center' }}>
            <MoveDemo exerciseId={demo} color={colors.fitness} height={170} caption={false} />
          </Card>
        )}
        <T>{t(`levelTest.tests.${id}.how`)}</T>
        {id === 'pushups' && sex === 'female' && (
          <T variant="small" muted>
            {t('levelTest.tests.pushups.kneeHint')}
          </T>
        )}

        {kind === 'reps60' && <Countdown seconds={60} key={id} />}
        {kind === 'seconds' && <Stopwatch key={id} max={id === 'singleLeg' ? 60 : 600} onStop={(s) => setValue(s)} />}

        {kind === 'choice' ? (
          <View style={{ gap: spacing.sm }}>
            {REACH_CHOICES.map((c) => (
              <Option key={c} label={t(`levelTest.reach.${c}`)} selected={value === REACH_VALUE[c]} onPress={() => setValue(REACH_VALUE[c])} />
            ))}
          </View>
        ) : (
          <NumberField
            label={kind === 'seconds' ? t('levelTest.secondsLabel') : t('levelTest.repsLabel')}
            value={value}
            onChange={setValue}
          />
        )}

        <Button title={t('common.next')} icon="arrow-forward" disabled={value === undefined} onPress={next} />
        <Button
          title={t('levelTest.skipTest')}
          variant="ghost"
          onPress={() => {
            setUserSkipped((p) => [...p, id]);
            next();
          }}
        />
      </Screen>
    );
  }

  // Ergebnis
  return (
    <Screen showHeaderActions={false} onBack={() => router.back()} eyebrow={t('levelTest.resultEyebrow')} title={t(`levels.${level}`)}>
      <T muted>{results.length ? t(`levelTest.levelText.${level}`) : t('levelTest.noResults')}</T>
      <Card style={{ gap: spacing.md }}>
        {results.map((r) => (
          <View key={r.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.md }}>
              <T style={{ flex: 1 }}>{t(`levelTest.tests.${r.id}.name`)}</T>
              <T variant={r.id === 'reach' ? 'h3' : 'numberSm'} style={{ flexShrink: 1, textAlign: 'right' }}>
                {format(r, t)}
              </T>
            </View>
            <RatingBar rating={r.rating} />
            {r.id !== 'reach' && (
              <T variant="label" faint>
                {(() => {
                  const [low, high] = bandFor(r.id, age, sex);
                  return t('levelTest.band', { low, high: high - 1 });
                })()}
              </T>
            )}
          </View>
        ))}
      </Card>
      <T variant="small" faint>
        {t('levelTest.provisional')}
      </T>
      {!saved ? (
        <Button
          title={t('levelTest.apply')}
          icon="checkmark"
          disabled={!results.length}
          onPress={() => {
            saveLevelTest({ date: new Date().toISOString(), results, skipped: [...skipped, ...userSkipped], level });
            setSaved(true);
          }}
        />
      ) : (
        <>
          <Card style={{ backgroundColor: colors.fitnessSoft }}>
            <T>{t('levelTest.applied')}</T>
          </Card>
          <Button title={t('levelTest.toPlan')} icon="arrow-forward" onPress={() => router.replace('/training')} />
        </>
      )}
    </Screen>
  );
}

function format(r: TestResult, t: (k: string, p?: Record<string, string | number>) => string) {
  if (r.id === 'reach') return t(`levelTest.reach.${REACH_CHOICES[r.value]}`);
  return TEST_KIND[r.id] === 'seconds' ? `${r.value} s` : `${r.value}×`;
}

function RatingBar({ rating }: { rating: Rating }) {
  const { colors, t } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= rating ? colors.fitness : colors.surfaceAlt }} />
      ))}
      <T variant="label" muted style={{ width: 70, textAlign: 'right' }}>
        {t(`levelTest.rating.${rating}`)}
      </T>
    </View>
  );
}

function NumberField({ label, value, onChange }: { label: string; value?: number; onChange: (n: number | undefined) => void }) {
  const { colors } = useApp();
  return (
    <View style={{ gap: spacing.xs }}>
      <T variant="label" muted>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        keyboardType="number-pad"
        value={value === undefined ? '' : String(value)}
        onChangeText={(s) => {
          const n = parseInt(s.replace(/[^0-9]/g, ''), 10);
          onChange(Number.isFinite(n) ? n : undefined);
        }}
        placeholder="0"
        placeholderTextColor={colors.textFaint}
        style={[font.number, { color: colors.text, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.lg, height: 64 }]}
      />
    </View>
  );
}

/** 60-Sekunden-Countdown für den Aufstehtest */
function Countdown({ seconds }: { seconds: number }) {
  const { t, colors } = useApp();
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running || left <= 0) return;
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
  }, [running, left]);
  const done = left <= 0;
  return (
    <Card style={{ alignItems: 'center', gap: spacing.md }}>
      <T variant="hero" style={{ color: done ? colors.fitness : colors.text }}>
        {left}
      </T>
      <T variant="small" muted>
        {done ? t('levelTest.timeUp') : running ? t('levelTest.countRunning') : t('levelTest.countReady')}
      </T>
      {!running && !done && <Button title={t('levelTest.startTimer')} icon="play" onPress={() => setRunning(true)} />}
      {done && (
        <Pressable onPress={() => { setLeft(seconds); setRunning(false); }}>
          <T variant="label" accent>
            {t('levelTest.again')}
          </T>
        </Pressable>
      )}
    </Card>
  );
}

/** Stoppuhr für Halteübungen */
function Stopwatch({ max, onStop }: { max: number; onStop: (s: number) => void }) {
  const { t, colors } = useApp();
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [last, setLast] = useState(0);
  const stopped = useRef(false);
  const elapsed = start ? Math.min(max, Math.floor((now - start) / 1000)) : last;
  useEffect(() => {
    if (!start) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [start]);
  useEffect(() => {
    if (start && elapsed >= max && !stopped.current) {
      stopped.current = true;
      onStop(max);
      setLast(max);
      setStart(null);
    }
  }, [elapsed, max, start, onStop]);
  return (
    <Card style={{ alignItems: 'center', gap: spacing.md }}>
      <T variant="hero">{elapsed} s</T>
      {start ? (
        <Button
          title={t('levelTest.stop')}
          icon="stop"
          onPress={() => {
            stopped.current = true;
            onStop(elapsed);
            setLast(elapsed);
            setStart(null);
          }}
        />
      ) : (
        <Button
          title={t('levelTest.startTimer')}
          icon="play"
          variant="secondary"
          onPress={() => {
            stopped.current = false;
            setNow(Date.now());
            setStart(Date.now());
          }}
        />
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textFaint} />
        <T variant="label" faint>
          {t('levelTest.stopHint')}
        </T>
      </View>
    </Card>
  );
}
