import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function T({
  children,
  variant = 'body',
  muted,
  accent,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: keyof typeof font;
  muted?: boolean;
  accent?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { colors } = useApp();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[font[variant], { color: accent ? colors.accentText : muted ? colors.textMuted : colors.text }, style]}
    >
      {children}
    </Text>
  );
}

/** Bildschirm mit Kopfzeile: Titel links, KI-Coach und Profil rechts (wie im Konzept). */
export function Screen({
  title,
  children,
  showHeaderActions = true,
  scroll = true,
  onBack,
}: {
  title?: string;
  children: ReactNode;
  showHeaderActions?: boolean;
  scroll?: boolean;
  /** Zeigt links einen Zurück-Button */
  onBack?: () => void;
}) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
      {onBack && <IconButton icon="chevron-back" label="Zurück" onPress={onBack} />}
      <T variant={onBack ? 'h2' : 'h1'} style={{ flex: 1 }} numberOfLines={1}>
        {title ?? ''}
      </T>
      {showHeaderActions && (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <IconButton icon="sparkles" label="KI-Coach" onPress={() => router.push('/coach')} highlight />
          <IconButton icon="person-circle-outline" label="Profil" onPress={() => router.push('/profile')} />
        </View>
      )}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg }}>
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  highlight,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  highlight?: boolean;
}) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconBtn,
        { backgroundColor: highlight ? colors.accent : colors.surfaceAlt, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name={icon} size={20} color={highlight ? colors.onAccent : colors.text} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useApp();
  const bg =
    variant === 'primary' ? colors.accent : variant === 'secondary' ? colors.surfaceAlt : 'transparent';
  const fg =
    variant === 'primary' ? colors.onAccent : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={18} color={fg} />}
      <Text style={[font.h3, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

/** Auswahlkachel für Onboarding und Einstellungen */
export function Option({
  label,
  hint,
  selected,
  onPress,
  icon,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.option,
        {
          backgroundColor: selected ? colors.surfaceAlt : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
        },
      ]}
    >
      {icon && <Ionicons name={icon} size={22} color={selected ? colors.accentText : colors.textMuted} />}
      <View style={{ flex: 1 }}>
        <T variant="h3">{label}</T>
        {hint ? <T variant="small" muted>{hint}</T> : null}
      </View>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        color={selected ? colors.accentText : colors.border}
      />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: selected ? colors.accent : colors.surfaceAlt, borderColor: selected ? colors.accent : colors.border },
      ]}
    >
      <Text style={[font.small, { color: selected ? colors.onAccent : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Ring({
  progress,
  size = 72,
  stroke = 8,
  label,
  value,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  label: string;
  value: string;
}) {
  const { colors } = useApp();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ alignItems: 'center', gap: spacing.xs }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - p)}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <T variant="small">{value}</T>
      </View>
      <T variant="small" muted>
        {label}
      </T>
    </View>
  );
}

export function LineChart({ values, height = 120 }: { values: number[]; height?: number }) {
  const { colors } = useApp();
  const width = 300;
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => `${(i / (values.length - 1)) * (width - 16) + 8},${height - 8 - ((v - min) / span) * (height - 16)}`)
    .join(' ');
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Polyline points={pts} fill="none" stroke={colors.accent} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T variant="label" muted>
        {label}
      </T>
      <T variant="h2">{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  iconBtn: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: 1 },
});
