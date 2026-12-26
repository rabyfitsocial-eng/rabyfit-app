import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Intro } from '@/components/Intro';
import { sheetOptions } from '@/components/Sheet';
import { Button, T } from '@/components/ui';
import { AppProvider, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

// Das Startbild des Handys bleibt stehen, bis das animierte Monogramm übernimmt
SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigator() {
  const { ready, loadFailed, retryLoad, scheme, colors, t } = useApp();
  const [fontsLoaded] = useFonts({
    Archivo_400Regular: require('../../assets/fonts/Archivo_400Regular.ttf'),
    Archivo_500Medium: require('../../assets/fonts/Archivo_500Medium.ttf'),
    Archivo_600SemiBold: require('../../assets/fonts/Archivo_600SemiBold.ttf'),
    Archivo_700Bold: require('../../assets/fonts/Archivo_700Bold.ttf'),
    ArchivoExpanded_700Bold: require('../../assets/fonts/ArchivoExpanded_700Bold.ttf'),
  });
  const [intro, setIntro] = useState(true);
  const introDone = useCallback(() => setIntro(false), []);
  const failed = loadFailed && fontsLoaded;
  const usable = ready && fontsLoaded;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.line,
    },
  };
  const sheet = { ...sheetOptions, contentStyle: sheetOptions.presentation === 'formSheet' ? { backgroundColor: colors.sheet } : sheetOptions.contentStyle };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={intro || scheme === 'dark' ? 'light' : 'dark'} />
      {/* Speicher nicht lesbar: nichts überschreiben, sondern noch einmal versuchen lassen */}
      {failed ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }}>
          <T variant="h1">{t('notice.loadFailed.title')}</T>
          <T muted>{t('notice.loadFailed.text')}</T>
          <Button title={t('notice.loadFailed.button')} onPress={retryLoad} />
        </View>
      ) : usable ? (
        <ThemeProvider value={navTheme}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="coach" options={{ presentation: 'modal' }} />
            <Stack.Screen name="profile" />
            <Stack.Screen name="workout/[day]" />
            <Stack.Screen name="office-break" />
            <Stack.Screen name="exercises" />
            <Stack.Screen name="camera" options={{ gestureEnabled: false }} />
            <Stack.Screen name="level-test" />
            <Stack.Screen name="account" />
            <Stack.Screen name="exercise/[id]" />
            <Stack.Screen name="food/index" />
            <Stack.Screen name="food/portion" />
            <Stack.Screen name="food/own" />
            <Stack.Screen name="food/scan" />
            <Stack.Screen name="food/photo" />
            <Stack.Screen name="food/goal" />
            <Stack.Screen name="food/week" />
            <Stack.Screen name="trend/[metric]" />
            <Stack.Screen name="sleep/index" />
            <Stack.Screen name="sheet/food" options={sheet} />
            <Stack.Screen name="sheet/form" options={sheet} />
            <Stack.Screen name="sheet/sleep" options={sheet} />
            <Stack.Screen name="sheet/week" options={sheet} />
            <Stack.Screen name="sheet/vision" options={sheet} />
            <Stack.Screen name="sheet/exercise" options={sheet} />
            <Stack.Screen name="sheet/log" options={sheet} />
            <Stack.Screen name="sheet/privacy" options={sheet} />
          </Stack>
        </ThemeProvider>
      ) : null}
      {intro && <Intro ready={usable || failed} onDone={introDone} />}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <RootNavigator />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
