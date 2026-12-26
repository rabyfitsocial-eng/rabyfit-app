import { TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { font, noOutline, spacing } from '@/theme/colors';

/** Eingabezeile mit feiner Linie: links Bezeichnung, rechts Wert */
export function Field({
  label,
  hint,
  value,
  onChange,
  keyboard = 'decimal-pad',
  autoFocus,
  maxLength = 7,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (s: string) => void;
  keyboard?: KeyboardTypeOptions;
  autoFocus?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  const { colors } = useApp();
  const text = keyboard === 'default';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, borderTopWidth: 1, borderTopColor: colors.line }}>
      <View style={text ? undefined : { flex: 1 }}>
        <T variant="h3">{label}</T>
        {hint ? (
          <T variant="small" muted>
            {hint}
          </T>
        ) : null}
      </View>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        autoFocus={autoFocus}
        selectTextOnFocus={!text}
        maxLength={maxLength}
        placeholder={placeholder ?? (text ? undefined : '0')}
        placeholderTextColor={colors.textFaint}
        style={[text ? font.h3 : font.numberSm, { color: colors.text, textAlign: 'right', paddingVertical: spacing.md, ...noOutline, minWidth: 96, flex: text ? 1 : undefined, width: text ? undefined : maxLength > 8 ? 176 : 120 }]}
      />
    </View>
  );
}
