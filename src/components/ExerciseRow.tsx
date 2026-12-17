import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { T, type IconName } from '@/components/ui';
import { exerciseName, type CatalogExercise } from '@/lib/catalog';
import type { Pattern } from '@/lib/exercises';
import { muscleById } from '@/lib/muscles';
import { useApp } from '@/state/AppState';
import { radius, spacing } from '@/theme/colors';

/** Bereich einer Übung für Farbe und Symbol: Recovery (Beweglichkeit, Büro), Prevention (Rumpf), sonst Fitness */
export function areaOf(pattern: Pattern): 'fitness' | 'recovery' | 'prevention' {
  if (pattern === 'mobility' || pattern === 'office') return 'recovery';
  if (pattern === 'core') return 'prevention';
  return 'fitness';
}

const ICON: Record<'fitness' | 'recovery' | 'prevention', IconName> = {
  fitness: 'barbell-outline',
  recovery: 'leaf-outline',
  prevention: 'shield-checkmark-outline',
};

const LEVEL_DOTS = { beginner: 1, intermediate: 2, advanced: 3 } as const;

export function ExerciseRow({ exercise: e, onPress }: { exercise: CatalogExercise; onPress: () => void }) {
  const { t, lang, colors } = useApp();
  const area = areaOf(e.pattern);
  const color = colors[area];
  const soft = colors[`${area}Soft` as const];
  const muscles = e.primaryMuscles.map((m) => muscleById(m)?.name[lang]).filter(Boolean).join(', ');
  const equip = e.equipment.length ? e.equipment.map((q) => t(`equipment.${q}`)).join(', ') : t('library.noEquipment');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={exerciseName(e, lang)}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 52, height: 52, borderRadius: radius.md, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={ICON[area]} size={22} color={color} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h3" numberOfLines={2}>
          {exerciseName(e, lang)}
        </T>
        <T variant="small" muted numberOfLines={1}>
          {muscles} · {equip}
        </T>
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }} accessibilityLabel={t(`levels.${e.level}`)}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: i <= LEVEL_DOTS[e.level] ? color : colors.line }} />
          ))}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
    </Pressable>
  );
}
