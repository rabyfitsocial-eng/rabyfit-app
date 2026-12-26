import { useState } from 'react';
import { View } from 'react-native';

import { Ring } from '@/components/kit';
import { closeSheet, Sheet } from '@/components/Sheet';
import { StepSlider } from '@/components/StepSlider';
import { Button, T } from '@/components/ui';
import { haptic } from '@/lib/haptic';
import { checkInFor, localDay, RATINGS as KEYS, readinessScore, type CheckIn } from '@/lib/readiness';
import { mainOn } from '@/lib/sleep';
import { useApp } from '@/state/AppState';
import { useAdvice } from '@/state/useAdvice';
import { spacing } from '@/theme/colors';

const STEPS = [1, 2, 3, 4, 5];

/** Angefangene Angaben, falls die Seite versehentlich zugewischt wird. Nur bis die App schließt, nur für heute und dieselbe Einwilligung. */
let unsaved: { key: string; d: Partial<CheckIn>; rated?: number } | null = null;

/** Tagesform eintragen oder ändern. Nichts ist vorausgewählt, nur die heute schon eingetragene Schlafqualität wird übernommen. */
export default function FormSheet() {
  const { t, checkins, profile, sleep, saveCheckIn } = useApp();
  const key = `${localDay()} ${profile?.consentAt}`;
  const rated = mainOn(sleep.entries, localDay())?.quality;
  const [d, setD] = useState<Partial<CheckIn>>(() => {
    if (unsaved?.key !== key) return { sleep: rated, ...checkInFor(checkins) };
    // Seit dem Zuwischen den Schlaf neu bewertet: Die neuere Angabe gilt
    return rated && rated !== unsaved.rated ? { ...unsaved.d, sleep: rated } : unsaved.d;
  });
  const set = (k: (typeof KEYS)[number], v: number) => {
    const next = { ...d, [k]: v };
    unsaved = { key, d: next, rated };
    setD(next);
  };
  const complete = KEYS.every((k) => d[k]);
  const score = complete ? readinessScore(d as CheckIn) : null;
  const adviceFor = useAdvice();
  return (
    <Sheet
      title={t('recovery.checkTitle')}
      text={score === null ? t('recovery.checkShort') : t(`recovery.status.${adviceFor({ ...(d as CheckIn), date: localDay() }).advice}`)}
      aside={
        <Ring progress={(score ?? 0) / 100} size={70} width={7}>
          <T variant="numberSm">{score ?? '–'}</T>
        </Ring>
      }
    >
      <View style={{ gap: spacing.xs }}>
        {KEYS.map((k) => (
          <View key={k}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T variant="h3">{t(`recovery.${k}`)}</T>
              <T variant="small" muted>
                {k === 'sleep' && rated && d.sleep === rated ? `${t('sleep.fromEntry')}, ${t(`recovery.words.sleep.${rated}`)}` : d[k] ? t(`recovery.words.${k}.${d[k]}`) : ''}
              </T>
            </View>
            <StepSlider label={t(`recovery.${k}`)} values={STEPS} value={d[k]} onChange={(v) => set(k, v)} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -6, marginBottom: spacing.sm }}>
              <T variant="label" muted>
                {t(`recovery.${k}Low`)}
              </T>
              <T variant="label" muted>
                {t(`recovery.${k}High`)}
              </T>
            </View>
          </View>
        ))}
      </View>
      <T variant="label" muted>
        {t('recovery.notMeasured')}
      </T>
      <Button
        title={t('recovery.save')}
        disabled={!complete}
        onPress={() => {
          saveCheckIn({ date: localDay(), form: d.form!, sleep: d.sleep!, muscles: d.muscles!, load: d.load! });
          unsaved = null;
          haptic.done();
          closeSheet();
        }}
      />
    </Sheet>
  );
}
