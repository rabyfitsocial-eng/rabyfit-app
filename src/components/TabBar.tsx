import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';
import { font, radius } from '@/theme/colors';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home-outline', 'home'],
  training: ['barbell-outline', 'barbell'],
  recovery: ['leaf-outline', 'leaf'],
  health: ['shield-checkmark-outline', 'shield-checkmark'],
  add: ['add', 'add'],
  nutrition: ['restaurant-outline', 'restaurant'],
  progress: ['stats-chart-outline', 'stats-chart'],
};

/** Tabs, die in Version 1 ausgeblendet sind (siehe src/config/features.ts) */
const HIDDEN = new Set<string>([...(FEATURES.quickAdd ? [] : ['add']), ...(FEATURES.nutrition ? [] : ['nutrition'])]);

/** Schwebende Tab-Leiste mit zentraler Schnellaktion */
export function TabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        {state.routes.map((route, index) => {
          if (HIDDEN.has(route.name)) return null;
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const [icon, iconActive] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          // Bereichsfarbe für den aktiven Tab
          const areaColor =
            route.name === 'training' ? colors.fitness : route.name === 'recovery' ? colors.recovery : route.name === 'health' ? colors.prevention : colors.text;
          const onPress = () => {
            if (!focused) navigateToTab(route.key);
          };
          if (route.name === 'add') {
            return (
              <Pressable key={route.key} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.item}>
                <View style={[styles.plus, { backgroundColor: colors.accent }]}>
                  <Ionicons name="add" size={28} color={colors.onAccent} />
                </View>
              </Pressable>
            );
          }
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              style={styles.item}
            >
              <Ionicons name={focused ? iconActive : icon} size={22} color={focused ? areaColor : colors.textFaint} />
              <Text style={[font.small, { fontSize: 11, lineHeight: 13, color: focused ? colors.text : colors.textFaint }]} numberOfLines={1}>
                {label}
              </Text>
              <View style={[styles.dot, { backgroundColor: focused ? (areaColor === colors.text ? colors.accent : areaColor) : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 68,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  plus: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 4, height: 4, borderRadius: 2 },
});
