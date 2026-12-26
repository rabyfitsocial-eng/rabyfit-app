import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type Glyph } from '@/components/Icon';
import { ExerciseThumb, HeroFigure } from '@/components/kit';
import { Band, T } from '@/components/ui';
import { exerciseById } from '@/lib/exercises';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Fläche mit Figur: worum geht es, wie lange, was kommt dran. Darunter Platz für die Haupthandlung. */
export function WorkoutBand({
  label,
  title,
  meta,
  note,
  figure,
  height = 190,
  style,
  aside,
  children,
}: {
  label: string;
  title: string;
  meta: { icon: Glyph; text: string }[];
  note?: string;
  /** Übungen in der Reihenfolge. Die erste mit großem Bild steht daneben. */
  figure: string[];
  /** Mindesthöhe des Teils mit der Figur */
  height?: number;
  style?: StyleProp<ViewStyle>;
  /** Zusätzliches neben der Figur, z. B. Satzfortschritt */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useApp();
  return (
    <Band style={[{ gap: 0 }, style]}>
      <View style={{ minHeight: height }}>
        <View style={{ position: 'absolute', right: -spacing.lg, top: -spacing.xl }}>
          <HeroFigure ids={figure} width={190} height={height + spacing.xl * (children ? 1 : 2)} />
        </View>
        <View style={{ maxWidth: '64%', gap: 5, alignItems: 'flex-start' }}>
          <T variant="label" accent style={{ fontFamily: 'Archivo_600SemiBold' }}>
            {label}
          </T>
          <T variant="h1">{title}</T>
          {meta.map((m) => (
            <View key={m.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name={m.icon} size={17} color={colors.textMuted} />
              <T variant="small" muted>
                {m.text}
              </T>
            </View>
          ))}
          {note ? (
            <T variant="small" muted style={{ marginTop: spacing.xs, maxWidth: '80%' }}>
              {note}
            </T>
          ) : null}
          {aside}
        </View>
      </View>
      {children}
    </Band>
  );
}

/** Reihe kleiner Übungsbilder. Passen nicht alle hinein, steht im letzten Feld, wie viele noch folgen. */
export function ThumbRow({ ids, onPress }: { ids: string[]; onPress?: (id: string) => void }) {
  const { lang, colors } = useApp();
  const max = 5;
  const shown = ids.length > max ? ids.slice(0, max - 1) : ids;
  return (
    <View style={{ flexDirection: 'row', gap: 7 }}>
      {shown.map((id) => (
        <Pressable
          key={id}
          accessibilityRole={onPress ? 'button' : 'image'}
          accessibilityLabel={exerciseById(id)?.name[lang] ?? id}
          disabled={!onPress}
          onPress={() => onPress?.(id)}
          style={({ pressed }) => ({ flex: 1, maxWidth: 84, opacity: pressed ? 0.6 : 1 })}
        >
          <ExerciseThumb id={id} raised fluid height={56} />
        </Pressable>
      ))}
      {ids.length > shown.length && (
        <View style={{ flex: 1, maxWidth: 84, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised }}>
          <T variant="h3" muted>
            +{ids.length - shown.length}
          </T>
        </View>
      )}
    </View>
  );
}
