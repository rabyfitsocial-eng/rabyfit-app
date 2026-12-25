import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';
import { fonts } from '@/theme/colors';

/**
 * Ausgeblendete Tabs (siehe src/config/features.ts). In die Leiste passen fünf Wörter:
 * Mit Ernährung öffnet sich die Körperkarte (health) über die Training-Seite.
 */
const HIDDEN = new Set<string>([...(FEATURES.quickAdd ? [] : ['add']), FEATURES.nutrition ? 'health' : 'nutrition']);

/** Schlichte Leiste nur mit Wörtern. Der aktive Tab trägt einen schrägen Strich wie im Logo. */
export function TabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.bg, borderTopColor: colors.line }]}>
      {state.routes.map((route, index) => {
        if (HIDDEN.has(route.name)) return null;
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={styles.item}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              style={{
                fontFamily: focused ? fonts.bodyBold : fonts.body,
                fontSize: 14,
                lineHeight: 18,
                color: focused ? colors.text : colors.textMuted,
              }}
              numberOfLines={1}
            >
              {label}
            </Text>
            <Svg width={24} height={5}>
              {focused && <Path d="M1.7 0H24L22.3 5H0Z" fill={colors.accent} />}
            </Svg>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderTopWidth: 1,
  },
  item: { minHeight: 52, minWidth: 44, justifyContent: 'center', gap: 6 },
});
