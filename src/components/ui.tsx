import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { LogoMark } from '@/components/Logo';
import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function T({
  children,
  variant = 'body',
  muted,
  faint,
  accent,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: keyof typeof font;
  muted?: boolean;
  faint?: boolean;
  accent?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const { colors } = useApp();
  const color = accent ? colors.accentText : faint ? colors.textFaint : muted ? colors.textMuted : colors.text;
  return (
    <Text numberOfLines={numberOfLines} style={[font[variant], { color }, style]}>
      {children}
    </Text>
  );
}

/** Bildschirm mit großem Titel. Rechts KI-Coach und Profil, wie im Konzept. */
export function Screen({
  title,
  eyebrow,
  children,
  showHeaderActions = true,
  onBack,
  contentStyle,
}: {
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  showHeaderActions?: boolean;
  onBack?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors, t } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Kopfzeile bleibt fest unter der Statusleiste, der Inhalt scrollt darunter. */}
      <View
        style={{
          paddingTop: insets.top + spacing.sm,
          paddingBottom: spacing.sm,
          paddingHorizontal: spacing.xl,
          backgroundColor: colors.bg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: insets.top + 44 + spacing.md,
          zIndex: 1,
        }}
      >
        {onBack ? <IconButton icon="arrow-back" label={t('common.back')} onPress={onBack} /> : <LogoMark size={32} />}
        <View style={{ flex: 1 }} />
        {showHeaderActions && (
          <>
            {FEATURES.coach && <IconButton icon="sparkles" label={t('coach.title')} onPress={() => router.push('/coach')} accent />}
            <IconButton icon="person-outline" label={t('profile.title')} onPress={() => router.push('/profile')} />
          </>
        )}
      </View>
      <ScrollView
        contentContainerStyle={[{ paddingTop: spacing.sm, paddingHorizontal: spacing.xl, paddingBottom: 140, gap: spacing.xl }, contentStyle]}
        showsVerticalScrollIndicator={false}
      >
        {(title || eyebrow) && (
          <View style={{ gap: spacing.xs }}>
            {eyebrow ? (
              <T variant="label" muted>
                {eyebrow}
              </T>
            ) : null}
            {title ? <T variant="display">{title}</T> : null}
          </View>
        )}
        {children}
      </ScrollView>
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  accent,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  accent?: boolean;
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
        { backgroundColor: colors.surface, borderColor: accent ? colors.accent : colors.line, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={18} color={accent ? colors.accentText : colors.text} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  return <View style={[styles.card, { backgroundColor: colors.surface }, style]}>{children}</View>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T variant="label" muted>
          {title}
        </T>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Divider({ vertical }: { vertical?: boolean }) {
  const { colors } = useApp();
  return (
    <View
      style={
        vertical
          ? { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.line }
          : { height: StyleSheet.hairlineWidth, backgroundColor: colors.line }
      }
    />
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
  const bg = variant === 'primary' ? colors.accent : variant === 'secondary' ? colors.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? colors.onAccent : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.35 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] },
        (variant === 'ghost' || variant === 'danger') && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}
    >
      <Text style={[font.button, { color: fg }]}>{title}</Text>
      {icon && <Ionicons name={icon} size={18} color={fg} />}
    </Pressable>
  );
}

/** Auswahlzeile für Onboarding und Einstellungen */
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
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        {
          backgroundColor: selected ? colors.accentSoft : colors.surface,
          borderColor: selected ? colors.accent : 'transparent',
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {icon && (
        <View style={[styles.optionIcon, { backgroundColor: selected ? colors.accent : colors.surfaceAlt }]}>
          <Ionicons name={icon} size={18} color={selected ? colors.onAccent : colors.textMuted} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h3">{label}</T>
        {hint ? (
          <T variant="small" muted>
            {hint}
          </T>
        ) : null}
      </View>
      <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.textFaint }]}>
        {selected && <View style={[styles.radioDot, { backgroundColor: colors.accent }]} />}
      </View>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: selected ? colors.text : colors.surface, borderColor: selected ? colors.text : colors.line },
      ]}
    >
      <Text style={[font.small, { color: selected ? colors.bg : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label }: { label: string }) {
  const { colors } = useApp();
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: colors.accent, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
      <Text style={[font.label, { color: colors.onAccent, fontSize: 10 }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ progress, height = 6 }: { progress: number; height?: number }) {
  const { colors } = useApp();
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
      <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: colors.accent, borderRadius: height }} />
    </View>
  );
}

/** Kennzahl mit großer Zahl in Condensed-Schrift */
export function Metric({ label, value, unit, small }: { label: string; value: string; unit?: string; small?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
        <T variant={small ? 'numberSm' : 'number'}>{value}</T>
        {unit ? (
          <T variant="small" muted>
            {unit}
          </T>
        ) : null}
      </View>
      <T variant="label" muted>
        {label}
      </T>
    </View>
  );
}

export function AreaChart({ values, height = 140 }: { values: number[]; height?: number }) {
  const { colors } = useApp();
  const width = 320;
  if (values.length < 2) return null;
  const min = Math.min(...values) - 0.5;
  const max = Math.max(...values) + 0.5;
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, height - ((v - min) / span) * (height - 12) - 6]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Defs>
        <SvgGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.accent} stopOpacity={0.28} />
          <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
        </SvgGradient>
      </Defs>
      <Path d={area} fill="url(#fill)" />
      <Path d={line} fill="none" stroke={colors.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  iconBtn: { width: 42, height: 42, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg },
  button: {
    height: 56,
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
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  optionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1 },
});
