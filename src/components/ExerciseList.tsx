import { View } from 'react-native';

import { Card, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Einfache Übungsliste (Name und Art). Die Detailseite mit MO/NIA kommt mit der Übungsdatenbank. */
export function ExerciseList({ ids, color }: { ids: string[]; color: string }) {
  const { t, lang, colors } = useApp();
  const items = ids.map(exerciseById).filter((e) => !!e);
  return (
    <Card style={{ paddingVertical: spacing.sm }}>
      {items.map((ex, i) => (
        <View
          key={ex.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: spacing.md,
            borderTopWidth: i ? 1 : 0,
            borderColor: colors.line,
          }}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
          <View style={{ flex: 1 }}>
            <T variant="h3">{ex.name[lang]}</T>
            <T variant="small" muted>
              {ex.timed ? t('areas.timed') : t('areas.reps')}
              {ex.perSide ? ` · ${t('workout.perSide')}` : ''}
              {ex.needs.length ? '' : ` · ${t('areas.noEquipment')}`}
            </T>
          </View>
        </View>
      ))}
    </Card>
  );
}
