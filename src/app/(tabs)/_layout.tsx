import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { useApp } from '@/state/AppState';

export default function TabsLayout() {
  const { profile, colors, t } = useApp();
  if (!profile) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.today'), tabBarIcon: ({ color, size }) => <Ionicons name="today-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="training"
        options={{ title: t('tabs.training'), tabBarIcon: ({ color, size }) => <Ionicons name="barbell-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: t('tabs.add'),
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: t('tabs.add'),
          tabBarIcon: () => (
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 8,
              }}
            >
              <Ionicons name="add" size={30} color={colors.onAccent} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="nutrition"
        options={{ title: t('tabs.nutrition'), tabBarIcon: ({ color, size }) => <Ionicons name="nutrition-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: t('tabs.progress'), tabBarIcon: ({ color, size }) => <Ionicons name="trending-up-outline" color={color as string} size={size} /> }}
      />
    </Tabs>
  );
}
