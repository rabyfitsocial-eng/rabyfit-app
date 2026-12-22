import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { AppProvider, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

function RootNavigator() {
  const { ready, loadFailed, retryLoad, scheme, colors, t } = useApp();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  // Speicher nicht lesbar: nichts überschreiben, sondern noch einmal versuchen lassen
  if (loadFailed && fontsLoaded)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }}>
        <T variant="h1">{t('notice.loadFailed.title')}</T>
        <T muted>{t('notice.loadFailed.text')}</T>
        <Button title={t('notice.loadFailed.button')} icon="refresh" onPress={retryLoad} />
      </View>
    );
  if (!ready || !fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen
          name="coach"
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen name="profile" />
        <Stack.Screen name="workout/[day]" />
        <Stack.Screen name="office-break" />
        <Stack.Screen name="exercises" />
        <Stack.Screen name="camera" options={{ gestureEnabled: false }} />
        <Stack.Screen name="level-test" />
        <Stack.Screen name="account" />
        <Stack.Screen name="exercise/[id]" />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}
