import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { Logo } from '@/components/Logo';
import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';
import { font, radius, SLANT, spacing } from '@/theme/colors';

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
  hero,
}: {
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  showHeaderActions?: boolean;
  onBack?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  /** Bild hinter dem Inhalt, scrollt mit */
  hero?: ReactNode;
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
        {onBack ? <IconButton icon="arrow-back" label={t('common.back')} onPress={onBack} /> : <Logo width={44} />}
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
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {hero}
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
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={22} color={accent ? colors.accentText : colors.text} />
    </Pressable>
  );
}

/** Abschnitt mit feiner Linie oben. Bewusst keine Kachel: kein Hintergrund, keine Rundung. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  return <View style={[styles.card, { borderTopColor: colors.line }, style]}>{children}</View>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T variant="h2">{title}</T>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Listenzeile mit feiner Linie: links Titel, rechts Wert. Ersetzt die früheren Kacheln. */
export function Row({
  title,
  hint,
  value,
  accent,
  onPress,
  children,
}: {
  title: string;
  hint?: string;
  value?: string;
  accent?: boolean;
  onPress?: () => void;
  /** Steht vor dem Wert, z. B. Satz-Striche */
  children?: ReactNode;
}) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h3" accent={accent}>
          {title}
        </T>
        {hint ? (
          <T variant="small" muted>
            {hint}
          </T>
        ) : null}
      </View>
      {children}
      {value ? (
        <T variant="small" muted style={{ textAlign: 'right', minWidth: 44, maxWidth: '45%' }}>
          {value}
        </T>
      ) : null}
    </Pressable>
  );
}

/** Zeile, die beim Antippen aufklappt. Für alles, was man nicht jedes Mal braucht. */
export function Fold({ title, value, children }: { title: string; value?: string; children: ReactNode }) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.row, { borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 }]}
      >
        <T variant="h3" style={{ flex: 1 }}>
          {title}
        </T>
        {value ? (
          <T variant="small" muted>
            {value}
          </T>
        ) : null}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>
      {open && <View style={{ gap: spacing.md, paddingBottom: spacing.lg }}>{children}</View>}
    </View>
  );
}

/** Ein schräger Strich je Satz: gefüllt = erledigt, leer = offen */
export function Slashes({ done, total, height = 18, color }: { done: number; total: number; height?: number; color?: string }) {
  const { colors } = useApp();
  const c = color ?? colors.accent;
  const w = height * 0.32;
  const lean = height * SLANT;
  const step = w + height * 0.32;
  const width = step * (total - 1) + w + lean + 2;
  return (
    <Svg width={width} height={height + 2}>
      {Array.from({ length: total }, (_, i) => {
        const x = 1 + i * step;
        return (
          <Path
            key={i}
            d={`M${x + lean} 1H${x + lean + w}L${x + w} ${height + 1}H${x}Z`}
            fill={i < done ? c : 'none'}
            stroke={c}
            strokeWidth={1.2}
          />
        );
      })}
    </Svg>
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
  const filled = variant === 'primary' || variant === 'secondary';
  const bg = variant === 'primary' ? colors.text : variant === 'secondary' ? colors.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? colors.bg : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { opacity: disabled ? 0.35 : pressed ? 0.8 : 1 },
        !filled && { borderWidth: 1, borderColor: colors.line },
        style,
      ]}
    >
      <View style={[styles.buttonBody, { backgroundColor: bg }]}>
        <Text style={[font.button, { color: fg, flexShrink: 1 }]}>{title}</Text>
        {icon && <Ionicons name={icon} size={18} color={fg} />}
      </View>
      {/* Schräge Kante wie im R-Logo */}
      {filled && (
        <View style={styles.buttonEdge}>
          {/* absolut, sonst wächst das Svg auf dem Handy mit und bläht den Knopf auf */}
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 19 56" preserveAspectRatio="none">
            <Path d="M0 0H19L0.6 56H0Z" fill={bg} />
          </Svg>
        </View>
      )}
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
  role = 'radio',
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  role?: 'radio' | 'checkbox';
}) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: selected } : { selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        {
          borderColor: selected ? colors.accent : colors.line,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {icon && (
        <Ionicons name={icon} size={20} color={selected ? colors.accentText : colors.textMuted} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h3">{label}</T>
        {hint ? (
          <T variant="small" muted>
            {hint}
          </T>
        ) : null}
      </View>
      <Slashes done={selected ? 1 : 0} total={1} />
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
        { backgroundColor: selected ? colors.text : 'transparent', borderColor: selected ? colors.text : colors.line },
      ]}
    >
      <Text style={[font.small, { color: selected ? colors.bg : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label }: { label: string }) {
  const { colors } = useApp();
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <T variant="label" accent>
        {label}
      </T>
    </View>
  );
}

export function ProgressBar({ progress, height = 4 }: { progress: number; height?: number }) {
  const { colors } = useApp();
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ height, backgroundColor: colors.line, overflow: 'hidden' }}>
      <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: colors.accent }} />
    </View>
  );
}

/** Kennzahl mit großer Zahl */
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
  iconBtn: { width: 44, height: 44, marginHorizontal: -11, alignItems: 'center', justifyContent: 'center' },
  card: { borderTopWidth: 1, paddingTop: spacing.lg, gap: spacing.lg },
  button: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  buttonBody: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingLeft: 18, paddingRight: 6, paddingVertical: 10 },
  buttonEdge: { width: 19, marginLeft: -0.5 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingVertical: spacing.md, borderTopWidth: 1 },
  chip: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1 },
});
