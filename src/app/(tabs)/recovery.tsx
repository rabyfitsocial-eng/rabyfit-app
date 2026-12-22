import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BodyMap } from '@/components/BodyMap';
import { ExerciseList } from '@/components/ExerciseList';
import { ReadinessRing } from '@/components/ReadinessRing';
import { Button, Card, Screen, Section, T } from '@/components/ui';
import { catalogById } from '@/lib/catalog';
import { EXERCISES } from '@/lib/exercises';
import { muscleById } from '@/lib/muscles';
import { nextPlanDay } from '@/lib/planGenerator';
import { adviceFor, checkInFor, localDay, readinessLevel, readinessScore, recentMuscleLoad, type CheckIn } from '@/lib/readiness';
import { useApp } from '@/state/AppState';
import { radius, spacing } from '@/theme/colors';

type Key = 'form' | 'sleep' | 'muscles' | 'load';
const KEYS: Key[] = ['form', 'sleep', 'muscles', 'load'];

/** Recovery-Assistent: Tages-Check, Empfehlung, zuletzt belastete Muskeln, Beweglichkeit. */
export default function Recovery() {
  const { t, lang, colors, checkins, saveCheckIn, logs, plan } = useApp();
  const today = checkInFor(checkins);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Partial<Record<Key, number>>>({});
  const mobility = EXERCISES.filter((e) => e.pattern === 'mobility').map((e) => e.id);
  const recent = recentMuscleLoad(logs, catalogById).slice(0, 8);
  const maxLoad = Math.max(1, ...recent.map((r) => r.sets));
  const loadMap = Object.fromEntries(recent.map((r) => [r.muscle, 0.3 + (0.7 * r.sets) / maxLoad]));

  const showForm = !today || editing;
  const complete = KEYS.every((k) => draft[k]);

  const save = () => {
    if (!complete) return;
    saveCheckIn({ date: localDay(), form: draft.form!, sleep: draft.sleep!, muscles: draft.muscles!, load: draft.load! });
    setEditing(false);
  };

  return (
    <Screen eyebrow={t('areas.recoveryEyebrow')} title={t('tabs.recovery')}>
      {showForm ? (
        <Card style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.xs }}>
            <T variant="h2">{t('recovery.checkTitle')}</T>
            <T variant="small" muted>
              {t('recovery.checkText')}
            </T>
          </View>
          {KEYS.map((k) => (
            <Rating key={k} k={k} value={draft[k]} onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))} />
          ))}
          <Button title={t('recovery.save')} onPress={save} disabled={!complete} />
        </Card>
      ) : (
        <Result
          c={today!}
          onEdit={() => {
            setDraft({ form: today!.form, sleep: today!.sleep, muscles: today!.muscles, load: today!.load });
            setEditing(true);
          }}
          onTrain={plan ? (light) => router.push({ pathname: '/workout/[day]', params: { day: nextPlanDay(plan, logs).id, ...(light ? { light: '1' } : {}) } }) : undefined}
        />
      )}

      {recent.length > 0 && (
        <Card style={{ alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', gap: spacing.lg }}>
            {(['front', 'back'] as const).map((v) => (
              <BodyMap key={v} view={v} height={220} color={colors.recovery} highlight={loadMap} onSelect={(m) => router.push({ pathname: '/exercises', params: { muscle: m } })} />
            ))}
          </View>
          <T variant="small" muted>
            {t('bodymap.recentTitle')}
          </T>
        </Card>
      )}

      <Section title={t('recovery.recent')}>
        {recent.length === 0 ? (
          <T variant="small" muted>
            {t('recovery.recentEmpty')}
          </T>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {recent.map(({ muscle, sets }) => (
              <Pressable
                key={muscle}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/exercises', params: { muscle } })}
                style={{ backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8, flexDirection: 'row', gap: 6 }}
              >
                <T variant="small" style={{ fontFamily: 'Inter_600SemiBold' }}>
                  {muscleById(muscle)?.name[lang] ?? muscle}
                </T>
                <T variant="small" muted>
                  {Math.max(1, Math.round(sets)) === 1 ? t('recovery.set') : t('recovery.sets', { n: Math.round(sets) })}
                </T>
              </Pressable>
            ))}
          </View>
        )}
      </Section>

      <Pressable accessibilityRole="button" onPress={() => router.push('/office-break')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.recoverySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="cafe-outline" size={22} color={colors.recovery} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h3">{t('today.officeBreak')}</T>
            <T variant="small" muted>
              {t('today.officeBreakText')}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Card>
      </Pressable>

      <Section title={t('areas.mobility')}>
        <ExerciseList ids={mobility} color={colors.recovery} />
      </Section>

      <T variant="small" faint>
        {t('recovery.disclaimer')}
      </T>
    </Screen>
  );
}

function Rating({ k, value, onChange }: { k: Key; value?: number; onChange: (v: number) => void }) {
  const { t, colors } = useApp();
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="h3">{t(`recovery.${k}`)}</T>
      <View style={{ flexDirection: 'row', gap: spacing.sm }} accessibilityRole="radiogroup" accessibilityLabel={t(`recovery.${k}`)}>
        {[1, 2, 3, 4, 5].map((v) => {
          const sel = value === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${t(`recovery.${k}`)} ${v}`}
              onPress={() => onChange(v)}
              style={{
                flex: 1,
                height: 48,
                borderRadius: radius.md,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: sel ? colors.recovery : colors.surfaceAlt,
              }}
            >
              <T variant="h3" style={{ color: sel ? colors.bg : colors.text }}>
                {v}
              </T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T variant="small" faint>
          1 = {t(`recovery.${k}Low`)}
        </T>
        <T variant="small" faint>
          5 = {t(`recovery.${k}High`)}
        </T>
      </View>
    </View>
  );
}

function Result({ c, onEdit, onTrain }: { c: CheckIn; onEdit: () => void; /** Fehlt, solange es keinen Plan gibt */ onTrain?: (light: boolean) => void }) {
  const { t, colors, lang, logs } = useApp();
  const score = readinessScore(c);
  const advice = adviceFor(c);
  // Heute schon trainiert? Dann keine erneute Trainingsaufforderung
  const trainedToday = logs.some((l) => localDay(new Date(l.date)) === localDay());
  const avg = ((c.form + c.sleep + c.muscles + c.load) / 4).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: 2 });
  return (
    <View style={{ gap: spacing.md }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <ReadinessRing score={score} label={t('recovery.score')} size={124} />
        <View style={{ flex: 1, gap: spacing.sm }}>
          <T variant="h2">{t(`recovery.levels.${readinessLevel(score)}`)}</T>
          {KEYS.map((k) => (
            <View key={k} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T variant="small" muted>
                  {t(`recovery.${k}`)}
                </T>
                <T variant="small">{c[k]}/5</T>
              </View>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.line }}>
                <View style={{ width: `${c[k] * 20}%`, height: 4, borderRadius: 2, backgroundColor: colors.recovery }} />
              </View>
            </View>
          ))}
        </View>
      </Card>
      <T variant="small" muted>
        {t('recovery.whyText', { score, avg })}
      </T>
      <Card style={{ gap: spacing.md, backgroundColor: colors.recoverySoft }}>
        <T>{trainedToday ? t('recovery.advice.doneToday') : !onTrain ? t('recovery.advice.noPlan') : t(`recovery.advice.${advice}`)}</T>
        {trainedToday || !onTrain || advice === 'recover' ? (
          <Button title={t('recovery.startMobility')} icon="leaf-outline" onPress={() => router.push('/office-break')} />
        ) : (
          <Button title={advice === 'trainLighter' ? t('recovery.startLight') : t('recovery.startTraining')} icon="arrow-forward" onPress={() => onTrain(advice === 'trainLighter')} />
        )}
      </Card>
      <Pressable accessibilityRole="button" onPress={onEdit} style={{ alignSelf: 'flex-start', paddingVertical: spacing.xs }}>
        <T variant="small" muted>
          {t('recovery.edit')}
        </T>
      </Pressable>
    </View>
  );
}
