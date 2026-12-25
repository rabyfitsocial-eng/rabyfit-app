import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BodyMap } from '@/components/BodyMap';
import { ExerciseList } from '@/components/ExerciseList';
import { Button, Fold, Lead, ProgressBar, Row, ScaleStep, Screen, Section, Slashes, T } from '@/components/ui';
import { catalogById } from '@/lib/catalog';
import { EXERCISES } from '@/lib/exercises';
import { nextPlanDay } from '@/lib/planGenerator';
import { adviceFor, checkInFor, localDay, readinessLevel, readinessScore, recentMuscleLoad, type CheckIn } from '@/lib/readiness';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

type Key = 'form' | 'sleep' | 'muscles' | 'load';
const KEYS: Key[] = ['form', 'sleep', 'muscles', 'load'];

/** Recovery-Assistent: Tages-Check, Empfehlung, zuletzt belastete Muskeln, Beweglichkeit. */
export default function Recovery() {
  const { t, checkins, saveCheckIn, logs, plan } = useApp();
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
    <Screen area={t('tabs.recovery')}>
      {showForm ? (
        <Lead label={t('recovery.score')} title={t('recovery.checkTitle')} text={t('recovery.checkText')}>
          {KEYS.map((k) => (
            <Rating key={k} k={k} value={draft[k]} onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))} />
          ))}
          <Button title={t('recovery.save')} onPress={save} disabled={!complete} />
        </Lead>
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
        <Section title={t('bodymap.recentTitle')}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xl }}>
            {(['front', 'back'] as const).map((v) => (
              <BodyMap key={v} view={v} height={300} highlight={loadMap} onSelect={(m) => router.push({ pathname: '/exercises', params: { muscle: m } })} />
            ))}
          </View>
        </Section>
      )}

      <Section title={t('areas.recoveryEyebrow')}>
        <View>
        <Row title={t('today.officeBreak')} hint={t('today.officeBreakText')} onPress={() => router.push('/office-break')} />
        <Fold title={t('areas.mobility')} value={t('today.exercises', { count: mobility.length })}>
          <ExerciseList ids={mobility} />
        </Fold>
        </View>
      </Section>

      <T variant="small" faint>
        {t('recovery.disclaimer')}
      </T>
    </Screen>
  );
}

function Rating({ k, value, onChange }: { k: Key; value?: number; onChange: (v: number) => void }) {
  const { t } = useApp();
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="h3">{t(`recovery.${k}`)}</T>
      <View style={{ flexDirection: 'row' }} accessibilityRole="radiogroup" accessibilityLabel={t(`recovery.${k}`)}>
        {[1, 2, 3, 4, 5].map((v) => (
          <ScaleStep key={v} label={String(v)} accessibilityLabel={`${t(`recovery.${k}`)} ${v}`} selected={value === v} onPress={() => onChange(v)} />
        ))}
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
  const { t, lang, logs } = useApp();
  const score = readinessScore(c);
  const advice = adviceFor(c);
  // Heute schon trainiert? Dann keine erneute Trainingsaufforderung
  const trainedToday = logs.some((l) => localDay(new Date(l.date)) === localDay());
  const avg = ((c.form + c.sleep + c.muscles + c.load) / 4).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: 2 });
  return (
    <Lead
      label={t('recovery.score')}
      title={t(`recovery.levels.${readinessLevel(score)}`)}
      text={trainedToday ? t('recovery.advice.doneToday') : !onTrain ? t('recovery.advice.noPlan') : t(`recovery.advice.${advice}`)}
    >
      {/* Zehn Striche für 0 bis 100 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }} accessible accessibilityLabel={`${t('recovery.score')} ${score}`}>
        <T variant="number">{score}</T>
        <Slashes done={Math.round(score / 10)} total={10} height={28} />
      </View>
      {trainedToday || !onTrain || advice === 'recover' ? (
        <Button title={t('recovery.startMobility')} onPress={() => router.push('/office-break')} />
      ) : (
        <Button title={advice === 'trainLighter' ? t('recovery.startLight') : t('recovery.startTraining')} onPress={() => onTrain(advice === 'trainLighter')} />
      )}
      <Fold title={t('recovery.details')}>
        {KEYS.map((k) => (
          <View key={k} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T variant="small" muted>
                {t(`recovery.${k}`)}
              </T>
              <T variant="small">{c[k]}/5</T>
            </View>
            <ProgressBar progress={c[k] / 5} />
          </View>
        ))}
        <T variant="small" muted>
          {t('recovery.whyText', { score, avg })}
        </T>
        <Button title={t('recovery.edit')} variant="secondary" onPress={onEdit} />
      </Fold>
    </Lead>
  );
}
