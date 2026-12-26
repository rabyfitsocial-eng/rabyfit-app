import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { haptic } from '@/lib/haptic';
import { parseClock, shiftClock } from '@/lib/sleep';
import { useApp } from '@/state/AppState';
import { font, noOutline, spacing } from '@/theme/colors';

const STEP = 15;

/** Uhrzeit: tippen („2330“ reicht) oder in 15-Minuten-Schritten. Blass steht die letzte Zeit als Vorschlag, eingetragen ist sie erst nach Antippen. */
export function ClockField({ label, value, suggestion, onChange }: { label: string; value: string; suggestion: string; onChange: (s: string) => void }) {
  const { t, colors } = useApp();
  const step = (by: number) => {
    haptic.tick();
    const now = parseClock(value);
    onChange(now ? shiftClock(now, by) : suggestion);
  };
  const side = (by: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${t(by < 0 ? 'sleep.earlier' : 'sleep.later')}`}
      onPress={() => step(by)}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={by < 0 ? 'minus' : 'plus'} size={18} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 60, borderTopWidth: 1, borderTopColor: colors.line }}>
      <T variant="h3" style={{ flex: 1 }}>
        {label}
      </T>
      {side(-STEP)}
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        onBlur={() => {
          const clean = parseClock(value);
          if (clean) onChange(clean);
        }}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={5}
        placeholder={suggestion}
        placeholderTextColor={colors.textFaint}
        style={[font.numberSm, { width: 76, textAlign: 'center', paddingVertical: spacing.md, color: colors.text, ...noOutline }]}
      />
      {side(STEP)}
    </View>
  );
}
