import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ExerciseList } from '@/components/ExerciseList';
import { Card, Screen, Section, T } from '@/components/ui';
import { EXERCISES } from '@/lib/exercises';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Recovery: Erholung und Beweglichkeit. Der Tages-Check (Schlaf, Muskeln, Belastung) kommt im nächsten Ausbauschritt. */
export default function Recovery() {
  const { t, colors } = useApp();
  const mobility = EXERCISES.filter((e) => e.pattern === 'mobility').map((e) => e.id);

  return (
    <Screen eyebrow={t('areas.recoveryEyebrow')} title={t('tabs.recovery')}>
      <T muted>{t('areas.recoveryIntro')}</T>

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

      <Card style={{ backgroundColor: colors.recoverySoft }}>
        <T variant="small">{t('areas.recoverySoon')}</T>
      </Card>
    </Screen>
  );
}
