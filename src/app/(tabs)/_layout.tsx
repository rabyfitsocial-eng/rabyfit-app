import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/TabBar';
import { FEATURES } from '@/config/features';
import { useApp } from '@/state/AppState';

export default function TabsLayout() {
  const { profile, t } = useApp();
  if (!profile) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="training" options={{ title: t('tabs.training') }} />
      <Tabs.Screen name="nutrition" options={{ title: t('tabs.nutrition'), href: FEATURES.nutrition ? undefined : null }} />
      <Tabs.Screen name="recovery" options={{ title: t('tabs.recovery') }} />
      <Tabs.Screen name="health" options={{ title: t('tabs.health') }} />
      <Tabs.Screen name="add" options={{ title: t('tabs.add'), href: FEATURES.quickAdd ? undefined : null }} />
      <Tabs.Screen name="progress" options={{ title: t('tabs.progress') }} />
    </Tabs>
  );
}
