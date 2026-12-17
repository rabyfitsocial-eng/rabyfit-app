import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { ExerciseList } from '@/components/ExerciseList';
import { Card, Screen, Section, T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/**
 * Health & Prevention: Stabilität, Haltung und Belastbarkeit (Fitness-Wording, keine medizinischen Aussagen).
 * Die Körperkarte kommt in einem eigenen Ausbauschritt.
 */
const STABILITY = ['bird_dog', 'dead_bug', 'side_plank', 'glute_bridge', 'back_extension', 'plank'];

export default function Health() {
  const { t, colors } = useApp();
  return (
    <Screen eyebrow={t('areas.healthEyebrow')} title={t('tabs.health')}>
      <T muted>{t('areas.healthIntro')}</T>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.preventionSoft }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="body-outline" size={22} color={colors.prevention} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="h3">{t('areas.bodyMap')}</T>
          <T variant="small" muted>
            {t('areas.bodyMapSoon')}
          </T>
        </View>
      </Card>

      <Section title={t('areas.stability')}>
        <ExerciseList ids={STABILITY} color={colors.prevention} />
      </Section>

      <T variant="small" faint>
        {t('areas.noMedical')}
      </T>
    </Screen>
  );
}
