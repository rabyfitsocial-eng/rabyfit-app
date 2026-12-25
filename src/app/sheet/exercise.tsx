import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ExerciseThumb } from '@/components/kit';
import { closeSheet, Sheet } from '@/components/Sheet';
import { Row, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { haptic } from '@/lib/haptic';
import { visionKindFor } from '@/lib/pose/rules';
import { lastSetsFor } from '@/lib/stats';
import { alternativesFor } from '@/lib/training';
import { useApp } from '@/state/AppState';

/** Übung aus dem Plan: Vorgabe, letztes Mal, Kamera, Tauschen. Mit `swap=1` direkt beim Tauschen. */
export default function ExerciseSheet() {
  const { t, lang, plan, profile, logs, settings, swapInPlan } = useApp();
  const params = useLocalSearchParams<{ id: string; day?: string; swap?: string }>();
  const [swapping, setSwapping] = useState(params.swap === '1');
  const ex = params.id ? exerciseById(params.id) : undefined;
  const day = plan?.days.find((d) => d.id === params.day);
  const planned = day?.exercises.find((e) => e.exerciseId === params.id);
  if (!ex)
    return (
      <Sheet>
        <T>{t('library.notFound')}</T>
      </Sheet>
    );

  if (swapping && day && profile) {
    const alternatives = alternativesFor(
      ex.id,
      profile,
      day.exercises.map((e) => e.exerciseId),
    );
    return (
      <Sheet title={t('steer.swap')} text={alternatives.length ? t('exerciseSheet.swapText', { name: ex.name[lang] }) : t('steer.noAlt')}>
        <View>
          {alternatives.map((a) => (
            <Row
              key={a.id}
              lead={<ExerciseThumb id={a.id} raised />}
              title={a.name[lang]}
              onPress={() => {
                swapInPlan(day.id, ex.id, a.id);
                haptic.done();
                closeSheet();
              }}
            />
          ))}
        </View>
      </Sheet>
    );
  }

  const last = lastSetsFor(logs, ex.id)?.filter((s) => s.done);
  const weight = last?.length ? Math.max(...last.map((s) => s.weight)) : 0;
  const kind = visionKindFor(ex.id);
  return (
    <Sheet
      title={ex.name[lang]}
      text={planned ? `${planned.sets} × ${planned.reps}${ex.timed ? ' s' : ''}, ${t('exerciseSheet.rest', { n: planned.restSec })}` : undefined}
      aside={<ExerciseThumb id={ex.id} raised width={104} height={104} />}
    >
      {last?.length ? (
        <View>
          <T variant="small" muted>
            {t('exerciseSheet.last')}
          </T>
          <T variant="h3">
            {weight > 0 ? `${weight.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')} kg, ` : ''}
            {last.map((s) => s.reps).join(' / ')}
            {ex.timed ? ' s' : ''}
          </T>
        </View>
      ) : null}
      <View>
        {kind && settings.vision !== false && (
          <Row icon="vision" title={t('exerciseSheet.vision')} onPress={() => router.replace({ pathname: '/camera', params: { kind, exercise: ex.id } })} />
        )}
        {day && planned && <Row icon="swap" title={t('steer.swap')} onPress={() => setSwapping(true)} />}
        <Row icon="list" title={t('exerciseSheet.details')} onPress={() => router.replace({ pathname: '/exercise/[id]', params: { id: ex.id } })} />
      </View>
    </Sheet>
  );
}
