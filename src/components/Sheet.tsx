import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Einstellungen für Seiten, die von unten hereinkommen. Auf dem Handy macht das System die Gesten. */
export const sheetOptions =
  Platform.OS === 'web'
    ? ({ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } } as const)
    : ({ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetCornerRadius: 16, sheetGrabberVisible: false } as const);

export const closeSheet = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Inhalt einer Seite von unten: Griff, Titel, dann wenige Zeilen */
export function Sheet({ title, text, aside, children }: { title?: string; text?: string; aside?: ReactNode; children: ReactNode }) {
  const { colors, t } = useApp();
  const insets = useSafeAreaInsets();
  const web = Platform.OS === 'web';
  const max = useWindowDimensions().height * 0.88;
  const [tall, setTall] = useState(false);
  const [up, setUp] = useState(!web);
  useEffect(() => setUp(true), []);
  const body = (
    <View onLayout={(e) => setTall(e.nativeEvent.layout.height > max)} style={{ paddingHorizontal: spacing.xl, paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm, backgroundColor: colors.sheet, gap: spacing.md }}>
      <View style={[styles.grab, { backgroundColor: colors.rule }]} />
      {(title || aside) && (
        <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: spacing.xs }}>
            {title ? <T variant="h1">{title}</T> : null}
            {text ? <T muted>{text}</T> : null}
          </View>
          {aside}
        </View>
      )}
      {children}
    </View>
  );
  // Passt der Inhalt nicht aufs Handy (große Schrift, langes Protokoll), wird er rollbar
  if (!web) return tall ? <ScrollView style={{ maxHeight: max, flexGrow: 0 }}>{body}</ScrollView> : body;
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={closeSheet} style={[StyleSheet.absoluteFill, { backgroundColor: '#0009' }]} />
      <View style={[{ maxHeight: '90%', borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', transform: [{ translateY: up ? 0 : 400 }] }, { transitionProperty: 'transform', transitionDuration: '260ms' } as object]}>
        <ScrollView>{body}</ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grab: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginTop: 10, marginBottom: spacing.xs, opacity: 0.7 },
});
