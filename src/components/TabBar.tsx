import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type Glyph } from '@/components/Icon';
import { Mark } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { haptic } from '@/lib/haptic';
import { useApp } from '@/state/AppState';
import { fonts } from '@/theme/colors';

/**
 * Ausgeblendete Tabs (siehe src/config/features.ts). In die Leiste passen fünf:
 * Mit Ernährung öffnet sich die Körperkarte (health) über die Training-Seite.
 */
const HIDDEN = new Set<string>([...(FEATURES.quickAdd ? [] : ['add']), FEATURES.nutrition ? 'health' : 'nutrition']);
const ICONS: Record<string, Glyph> = { index: 'today', training: 'training', nutrition: 'food', recovery: 'pulse', health: 'person', add: 'plus', progress: 'progress' };

const HEIGHT = 56;
/** Höhe der Leiste samt Gestenbereich des Handys */
export const useTabBarHeight = () => HEIGHT + Math.max(useSafeAreaInsets().bottom, 6);

/** Zeichen und Wort je Bereich. Der aktive Bereich trägt oben einen schrägen Strich wie im Logo. */
export function TabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const { colors } = useApp();
  const height = useTabBarHeight();
  return (
    <View style={[styles.bar, { height, paddingBottom: height - HEIGHT, backgroundColor: colors.bg, borderTopColor: colors.line }]}>
      {state.routes.map((route, index) => {
        if (HIDDEN.has(route.name)) return null;
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const color = focused ? colors.text : colors.textMuted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              if (focused) return;
              haptic.tick();
              navigateToTab(route.key);
            }}
            style={styles.item}
          >
            <View style={{ position: 'absolute', top: -1 }}>
              <Mark on={focused} />
            </View>
            <Icon name={ICONS[route.name]} size={23} color={color} />
            <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: focused ? fonts.bodySemi : fonts.bodyMedium, fontSize: 11, lineHeight: 14, color }} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingHorizontal: 6, borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
