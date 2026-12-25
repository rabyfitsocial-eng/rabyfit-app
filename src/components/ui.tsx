import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Logo } from '@/components/Logo';
import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';
import { font, SLANT, spacing } from '@/theme/colors';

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

/** Bildschirm. Hauptbereiche nennen ihren Namen neben dem Logo und beginnen mit `Lead`, Unterseiten haben einen Titel. */
export function Screen({
  area,
  title,
  eyebrow,
  children,
  showHeaderActions = true,
  onBack,
}: {
  /** Name des Hauptbereichs */
  area?: string;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  showHeaderActions?: boolean;
  onBack?: () => void;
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
        <View style={{ flex: 1 }}>{area ? <T variant="h3">{area}</T> : null}</View>
        {showHeaderActions && (
          <>
            {FEATURES.coach && <IconButton icon="sparkles" label={t('coach.title')} onPress={() => router.push('/coach')} accent />}
            <IconButton icon="person-outline" label={t('profile.title')} onPress={() => router.push('/profile')} />
          </>
        )}
      </View>
      <ScrollView
        contentContainerStyle={{ paddingTop: spacing.lg, paddingHorizontal: spacing.xl, paddingBottom: 120, gap: spacing.xxl }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {title ? <Lead label={eyebrow} title={title} small /> : null}
        {children}
      </ScrollView>
    </View>
  );
}

/** Beginn jeder Seite: wo bin ich, was ist die Aussage, was tue ich als Nächstes. Höchstens ein Hauptknopf. */
export function Lead({ label, title, text, small, children }: { label?: string; title: string; text?: string; small?: boolean; children?: ReactNode }) {
  // Auf schmalen Handys kleiner, damit „Ganzkörper B“ in eine Zeile passt
  const narrow = useWindowDimensions().width < 380;
  return (
    <View style={{ gap: spacing.xl }}>
      <View style={{ gap: spacing.sm }}>
        {label ? (
          <T variant="label" muted>
            {label}
          </T>
        ) : null}
        <T variant={small ? 'display' : 'hero'} style={narrow && !small ? { fontSize: 37, lineHeight: 39 } : undefined}>
          {title}
        </T>
        {text ? <T muted>{text}</T> : null}
      </View>
      {children}
    </View>
  );
}

/** Schräger Strich aus dem Logo. Zeigt überall, was gerade gewählt ist. */
export function Mark({ on }: { on: boolean }) {
  const { colors } = useApp();
  return (
    <Svg width={24} height={4}>
      {on && <Path d="M1.3 0H24L22.7 4H0Z" fill={colors.accent} />}
    </Svg>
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

/** Abschnitt mit kräftiger Linie und Überschrift */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const { colors } = useApp();
  return (
    <View style={{ gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.rule, paddingTop: spacing.md }}>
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
  checked,
  children,
}: {
  title: string;
  hint?: string;
  /** Macht die Zeile zum Schalter. Der Wert rechts sagt dann An oder Aus. */
  checked?: boolean;
  value?: string;
  accent?: boolean;
  onPress?: () => void;
  /** Steht vor dem Wert, z. B. Satz-Striche */
  children?: ReactNode;
}) {
  const { colors } = useApp();
  const content = (
    <>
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
          <T variant="small" muted={!checked} style={{ textAlign: 'right', minWidth: 44, maxWidth: '45%' }}>
            {value}
          </T>
        ) : null}
        {onPress && checked === undefined ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
    </>
  );
  // Ohne eigene Aktion keine Pressable: Ein gesperrter Rahmen würde auch die Knöpfe darin sperren
  if (!onPress) return <View style={[styles.row, { borderTopColor: colors.line }]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole={checked !== undefined ? 'switch' : 'button'}
      accessibilityState={checked !== undefined ? { checked } : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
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
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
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

/** `primary` ist die eine Haupthandlung der Seite. Alles andere ist eine Zeile mit Linie. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useApp();
  const primary = variant === 'primary';
  // Gesperrt mit fester Farbe statt Deckkraft, sonst scheint die Naht zur schrägen Kante durch
  const fill = disabled ? colors.line : colors.text;
  const fg = primary ? (disabled ? colors.textMuted : colors.bg) : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.textMuted : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { opacity: disabled && !primary ? 0.35 : pressed ? 0.7 : 1 },
        !primary && { borderTopWidth: 1, borderTopColor: colors.line },
        style,
      ]}
    >
      <View style={[styles.buttonBody, primary && { backgroundColor: fill, paddingLeft: 18, paddingRight: 6 }]}>
        <Text style={[primary ? font.button : font.h3, { color: fg, flexShrink: 1 }]}>{title}</Text>
        {variant === 'secondary' && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
      </View>
      {/* Schräge Kante wie im R-Logo */}
      {primary && (
        <View style={styles.buttonEdge}>
          {/* absolut, sonst wächst das Svg auf dem Handy mit und bläht den Knopf auf */}
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 19 56" preserveAspectRatio="none">
            <Path d="M0 0H19L0.6 56H0Z" fill={fill} />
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
  role = 'radio',
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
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

/** Auswahl als Wort. Gewähltes trägt den Strich, wie in der Leiste unten. */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.6 : 1 }]}>
      <Text style={[font.chip, { color: selected ? colors.text : colors.textMuted }]}>{label}</Text>
      <Mark on={!!selected} />
    </Pressable>
  );
}

/** Zahl aus einer Skala, z. B. 1 bis 5. Mehrere nebeneinander teilen sich eine Grundlinie. */
export function ScaleStep({ label, accessibilityLabel, selected, onPress }: { label: string; accessibilityLabel: string; selected: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.scaleStep, { borderBottomColor: selected ? colors.accent : colors.line, opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[font.numberSm, { color: selected ? colors.text : colors.textMuted }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label }: { label: string }) {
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
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Path d={line} fill="none" stroke={colors.accent} strokeWidth={2} />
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
  buttonBody: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: 10 },
  buttonEdge: { width: 19, marginLeft: -0.5 },
  scaleStep: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingVertical: spacing.md, borderTopWidth: 1 },
  chip: { minHeight: 44, minWidth: 44, justifyContent: 'center', gap: 4, paddingTop: 8, marginRight: 14 },
});
