import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const run = (fn: () => Promise<void>) => {
  // Im Browser gibt es kein Tippgefühl, und ein Handy ohne Vibration darf keinen Fehler zeigen
  if (Platform.OS !== 'web') fn().catch(() => undefined);
};

/** Dezentes Tippgefühl: `tick` beim Auswählen, `tap` beim Hauptknopf, `done` wenn etwas geschafft oder gespeichert ist. */
export const haptic = {
  tick: () => run(Haptics.selectionAsync),
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  done: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
