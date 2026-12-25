import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Icon, type Glyph } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { FEATURES } from '@/config/features';
import { haptic } from '@/lib/haptic';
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

/** Bildschirm. Hauptbereiche nennen ihren Namen neben dem Logo und beginnen mit `Lead`, Unterseiten ihren Titel neben „Zurück“. */
export function Screen({
  area,
  title,
  eyebrow,
  children,
  showHeaderActions = true,
  onBack,
  footer,
  bar,
}: {
  /** Name des Hauptbereichs */
  area?: string;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  showHeaderActions?: boolean;
  onBack?: () => void;
  /** Bleibt über der Leiste stehen, für die Haupthandlung */
  footer?: ReactNode;
  /** Bleibt beim Rollen unter der Kopfzeile stehen, z. B. ein Umschalter */
  bar?: ReactNode;
}) {
  const { colors, t } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Kopfzeile bleibt fest unter der Statusleiste, der Inhalt scrollt darunter. */}
      <View
        style={{
          paddingTop: insets.top,
          paddingHorizontal: spacing.xl,
          backgroundColor: colors.bg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: insets.top + 48,
          zIndex: 1,
        }}
      >
        {onBack ? <IconButton icon="arrow-back" label={t('common.back')} onPress={onBack} /> : <Logo width={34} />}
        <View style={{ flex: 1 }} accessibilityRole="header">
          {onBack && title ? (
            <>
              {eyebrow ? (
                <T variant="label" muted numberOfLines={1} style={{ fontSize: 12, lineHeight: 15 }}>
                  {eyebrow}
                </T>
              ) : null}
              <T variant="h2" numberOfLines={2}>
                {title}
              </T>
            </>
          ) : area ? (
            <T variant="h3">{area}</T>
          ) : null}
        </View>
        {showHeaderActions && (
          <>
            {FEATURES.coach && <IconButton icon="sparkles" label={t('coach.title')} onPress={() => router.push('/coach')} accent />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('profile.title')}
              hitSlop={8}
              onPress={() => router.push('/profile')}
              style={({ pressed }) => [styles.avatar, { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 }]}
            >
              <Icon name="person" size={19} />
            </Pressable>
          </>
        )}
      </View>
      {bar ? <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.xs, paddingBottom: spacing.sm }}>{bar}</View> : null}
      <ScrollView
        contentContainerStyle={{ paddingTop: spacing.sm, paddingHorizontal: spacing.xl, paddingBottom: footer ? 190 : 110, gap: spacing.xxl }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {title && !onBack ? <Lead label={eyebrow} title={title} small /> : null}
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

/** Beginn jeder Seite: wo bin ich, was ist die Aussage, was tue ich als Nächstes. Höchstens ein Hauptknopf. */
export function Lead({ label, title, text, small, children }: { label?: string; title: string; text?: string; small?: boolean; children?: ReactNode }) {
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        {label ? (
          <T variant="label" muted>
            {label}
          </T>
        ) : null}
        <T variant={small ? 'display' : 'hero'}>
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

/** Zusammengehöriger Block ohne Rahmen und Hintergrund */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Fläche von Rand zu Rand. Höchstens eine je Seite, für das Wichtigste. */
export function Band({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  return <View style={[styles.band, { backgroundColor: colors.surface }, style]}>{children}</View>;
}

/** Abschnitt mit Überschrift */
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

/** Listenzeile: links Zeichen und Titel, rechts Wert oder Schalter */
export function Row({
  title,
  hint,
  value,
  accent,
  onPress,
  checked,
  icon,
  lead,
  children,
}: {
  title: string;
  icon?: Glyph;
  /** Steht ganz links, z. B. ein Vorschaubild */
  lead?: ReactNode;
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
        {lead}
        {icon ? <Icon name={icon} color={colors.accentText} /> : null}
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
        {value && checked === undefined ? (
          <T variant="small" muted style={{ textAlign: 'right', minWidth: 44, maxWidth: '45%' }}>
            {value}
          </T>
        ) : null}
        {onPress && checked === undefined ? <Icon name="forward" size={18} color={colors.textMuted} /> : null}
        {checked !== undefined ? <Toggle on={checked} /> : null}
    </>
  );
  // Ohne eigene Aktion keine Pressable: Ein gesperrter Rahmen würde auch die Knöpfe darin sperren
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole={checked !== undefined ? 'switch' : 'button'}
      accessibilityState={checked !== undefined ? { checked } : undefined}
      onPress={() => {
        if (checked !== undefined) haptic.tick();
        onPress();
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

/** Schalter wie im System, in Markenfarben */
export function Toggle({ on }: { on: boolean }) {
  const { colors } = useApp();
  return (
    <View style={[styles.toggle, { backgroundColor: on ? colors.accent : colors.raised, alignItems: on ? 'flex-end' : 'flex-start' }]}>
      <View style={[styles.knob, { backgroundColor: on ? colors.bg : colors.textMuted }]} />
    </View>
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
        onPress={() => {
          haptic.tick();
          setOpen(!open);
        }}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
      >
        <T variant="h3" style={{ flex: 1 }}>
          {title}
        </T>
        {value ? (
          <T variant="small" muted>
            {value}
          </T>
        ) : null}
        <Icon name={open ? 'up' : 'down'} size={18} color={colors.textMuted} />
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

/** `primary` ist die eine Haupthandlung der Seite. Alles andere ist eine schlichte Zeile. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  icon,
  style,
}: {
  icon?: Glyph;
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useApp();
  const primary = variant === 'primary';
  // Gesperrt mit fester Farbe statt Deckkraft, sonst scheint die Naht zur schrägen Kante durch
  const fill = disabled ? colors.raised : colors.text;
  const fg = primary ? (disabled ? colors.textMuted : colors.bg) : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.textMuted : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        if (primary) haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { opacity: disabled && !primary ? 0.35 : pressed ? 0.8 : 1, transform: [{ scale: pressed && primary ? 0.985 : 1 }] },
        style,
      ]}
    >
      <View style={[styles.buttonBody, primary && { backgroundColor: fill, paddingLeft: 18, paddingRight: 6 }]}>
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <Text style={[primary ? font.button : font.h3, { color: fg, flex: 1 }]}>{title}</Text>
        {variant === 'secondary' && <Icon name="forward" size={18} color={colors.textMuted} />}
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

/** Auswahlfeld für Einrichtung und Einstellungen. Gewähltes ist hell ausgefüllt. */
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
  icon?: Glyph;
  role?: 'radio' | 'checkbox';
}) {
  const { colors } = useApp();
  const fg = selected ? colors.bg : colors.text;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: selected } : { selected }}
      onPress={() => {
        haptic.tick();
        onPress();
      }}
      style={({ pressed }) => [styles.option, { backgroundColor: selected ? colors.text : colors.surface, opacity: pressed ? 0.85 : 1 }]}
    >
      {icon ? <Icon name={icon} color={selected ? colors.bg : colors.accentText} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h3" style={{ color: fg }}>
          {label}
        </T>
        {hint ? (
          <T variant="small" style={{ color: selected ? colors.bg : colors.textMuted }}>
            {hint}
          </T>
        ) : null}
      </View>
      {selected ? <Icon name="check" size={20} color={fg} /> : <View style={{ width: 20 }} />}
    </Pressable>
  );
}

/** Kleines Auswahlfeld */
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: Glyph }) {
  const { colors } = useApp();
  const fg = selected ? colors.bg : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        haptic.tick();
        onPress();
      }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, { backgroundColor: selected ? colors.text : colors.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      {icon ? <Icon name={icon} size={19} color={selected ? colors.bg : colors.accentText} /> : null}
      <Text style={[font.chip, { color: fg }]}>{label}</Text>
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
      onPress={() => {
        haptic.tick();
        onPress();
      }}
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
    <View style={{ height, backgroundColor: colors.raised, overflow: 'hidden' }}>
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
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  card: { gap: spacing.lg },
  band: { marginHorizontal: -spacing.xl, padding: spacing.xl, gap: spacing.md, overflow: 'hidden' },
  toggle: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12 },
  button: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  buttonBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  buttonEdge: { width: 19, marginLeft: -0.5 },
  scaleStep: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 58,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 54, paddingVertical: spacing.sm },
  chip: { minHeight: 40, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13 },
});
