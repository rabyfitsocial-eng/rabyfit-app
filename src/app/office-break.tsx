import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, ProgressBar, Screen, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Büro-Pause: 5 Übungen je 1 Minute, ohne Geräte (von Ramy freigegeben, 17.12.2026). */
const OFFICE_BREAK: { id: string; dose: { de: string; en: string } }[] = [
  { id: 'office_shoulders', dose: { de: '30 s kreisen, 30 s Schulterblätter zusammenziehen', en: '30 s rolls, 30 s blade squeezes' } },
  { id: 'office_rotation', dose: { de: '8 je Seite, ruhig', en: '8 per side, slowly' } },
  { id: 'office_sit_stand', dose: { de: '10 bis 15, ohne Hände', en: '10 to 15, no hands' } },
  { id: 'office_hip_flexor', dose: { de: '30 s je Seite', en: '30 s per side' } },
  { id: 'office_calf', dose: { de: '15 bis 20, Hände am Tisch', en: '15 to 20, hands on the desk' } },
];
const SECONDS = 60;

export default function OfficeBreak() {
  const { t, lang } = useApp();
  const [index, setIndex] = useState(-1);
  const [left, setLeft] = useState(SECONDS);
  const [paused, setPaused] = useState(false);
  const done = index >= OFFICE_BREAK.length;

  useEffect(() => {
    if (index < 0 || done || paused) return;
    if (left <= 0) {
      setIndex((i) => i + 1);
      setLeft(SECONDS);
      return;
    }
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [index, left, paused, done]);

  const current = index >= 0 && !done ? OFFICE_BREAK[index] : null;
  const ex = current ? exerciseById(current.id) : null;

  return (
    <Screen title={t('office.title')} showHeaderActions={false} onBack={() => router.back()}>
      {index < 0 && (
        <View style={{ gap: spacing.lg }}>
          <T muted>{t('office.intro')}</T>
          {OFFICE_BREAK.map((o, i) => (
            <View key={o.id} style={{ gap: 2 }}>
              <T variant="h3">
                {i + 1}. {exerciseById(o.id)?.name[lang]}
              </T>
              <T variant="small" muted>
                {o.dose[lang]}
              </T>
            </View>
          ))}
          <Button title={t('office.start')} icon="play" onPress={() => setIndex(0)} />
        </View>
      )}

      {current && ex && (
        <View style={{ gap: spacing.lg }}>
          <T variant="label" muted>
            {t('office.of', { n: index + 1, total: OFFICE_BREAK.length })}
          </T>
          <T variant="display">{ex.name[lang]}</T>
          <T muted>{current.dose[lang]}</T>
          <T variant="hero" accent>
            0:{String(left).padStart(2, '0')}
          </T>
          <ProgressBar progress={(SECONDS - left) / SECONDS} />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button title={paused ? t('office.resume') : t('office.pause')} variant="ghost" onPress={() => setPaused(!paused)} style={{ flex: 1 }} />
            <Button
              title={t('office.next')}
              onPress={() => {
                setIndex(index + 1);
                setLeft(SECONDS);
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      )}

      {done && (
        <View style={{ gap: spacing.lg }}>
          <T variant="display">{t('office.done')}</T>
          <Button title={t('office.close')} icon="checkmark" onPress={() => router.back()} />
        </View>
      )}
    </Screen>
  );
}
