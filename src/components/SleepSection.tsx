import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { SleepBars } from '@/components/SleepBars';
import { Row, Section, T } from '@/components/ui';
import { shiftDay } from '@/lib/nutrition';
import { formatSleep, mainOn, summarizeSleep, totalOn } from '@/lib/sleep';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Schlaf auf der Recovery-Seite: heute, die letzten 7 Tage und der Weg zum Verlauf */
export function SleepSection() {
  const { t, sleep, colors } = useApp();
  const today = todayKey();
  const all = sleep.entries;
  const now = totalOn(all, today);
  const main = mainOn(all, today);
  const average = summarizeSleep(all, 'week', today).average;
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6));
  const history = () => router.push('/sleep');
  const detail = [main?.from && main.to ? `${main.from} – ${main.to}` : null, main?.quality ? t(`sleep.quality.${main.quality}`) : null, now.extra ? t('sleep.withExtra', { n: formatSleep(now.extra) }) : null].filter(Boolean).join(', ');
  return (
    <Section
      title={t('sleep.title')}
      action={
        average !== null ? (
          <T variant="small" muted>
            {t('sleep.weekAverage', { n: formatSleep(average) })}
          </T>
        ) : undefined
      }
    >
      <View>
        {all.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[now.total ? `${t('sleep.today')}: ${formatSleep(now.total)}` : null, detail, t('sleep.history')].filter(Boolean).join('. ')}
            onPress={history}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingBottom: spacing.sm, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <T variant={now.total ? 'number' : 'h3'}>{now.total ? formatSleep(now.total) : t('sleep.history')}</T>
              <T variant="small" muted>
                {now.total ? detail : t('sleep.notToday')}
              </T>
            </View>
            <View style={{ width: 104 }}>
              <SleepBars height={48} bars={days.map((d) => ({ start: d, ...totalOn(all, d), days: 0, label: '', a11y: '' }))} />
            </View>
            <Icon name="forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        <Row icon={main ? 'plus' : 'moon'} title={t(main ? 'sleep.addMore' : 'sleep.add')} hint={t(main ? 'sleep.addMoreHint' : 'sleep.addHint')} onPress={() => router.push('/sleep/entry')} />
      </View>
    </Section>
  );
}
