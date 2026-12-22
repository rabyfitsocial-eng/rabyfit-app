/**
 * Signal am Ende der Satzpause.
 * - App offen: das Handy vibriert.
 * - App im Hintergrund oder Handy gesperrt: eine lokale Mitteilung. Sie wird schon beim Start der Pause geplant,
 *   weil die App im Hintergrund nicht mehr zählt. Nichts davon läuft über einen Server.
 * Android kann die Mitteilung ohne Wecker-Erlaubnis etwas später zustellen.
 */
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { AppState, Platform, Vibration } from "react-native";

const supported = Platform.OS === "android" || Platform.OS === "ios";
const CHANNEL = "rest";
const ID = "rabyfit-rest";
const PATTERN = [0, 300, 150, 300];

if (supported)
  // Bei offener App reicht die Vibration
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

const allowed = (p: Notifications.NotificationPermissionsStatus) =>
  p.granted ||
  p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

/** Android-Kanal anlegen. Klappt das nicht (in Expo Go 58 der Fall), geht die Mitteilung über den Standardkanal. */
const ensureChannel = async (name: string) => {
  if (Platform.OS !== "android") return undefined;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name,
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: PATTERN,
    });
    return CHANNEL;
  } catch {
    return undefined;
  }
};

// Planen und Abbrechen nacheinander, damit nach „Pause überspringen“ keine alte Mitteilung übrig bleibt
let queue: Promise<unknown> = Promise.resolve();
const enqueue = (fn: () => Promise<unknown>) => {
  queue = queue.then(fn).catch(() => undefined);
};

export function scheduleRest(
  endsAt: number,
  text: { title: string; body: string; channel: string },
) {
  if (!supported) return;
  enqueue(async () => {
    await Notifications.cancelScheduledNotificationAsync(ID);
    if (!allowed(await Notifications.getPermissionsAsync())) return;
    const seconds = Math.round((endsAt - Date.now()) / 1000);
    if (seconds < 1) return;
    const channelId = await ensureChannel(text.channel);
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: { title: text.title, body: text.body, sound: "default" },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        ...(channelId ? { channelId } : {}),
      },
    });
  });
}

export function cancelRest() {
  if (supported)
    enqueue(() => Notifications.cancelScheduledNotificationAsync(ID));
}

/** Verbleibende Sekunden bis endsAt. Rechnet mit der Uhrzeit und stimmt deshalb auch nach einer Unterbrechung. */
export function useRestLeft(
  endsAt: number | null | undefined,
  onEnd: () => void,
) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    let over = false;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time < endsAt || over) return;
      over = true;
      // Nur vibrieren, wenn die Pause gerade eben endet, nicht bei einer Rückkehr nach Minuten
      if (time - endsAt < 1500 && AppState.currentState === "active")
        Vibration.vibrate(PATTERN);
      onEnd();
    };
    tick();
    const id = setInterval(tick, 500);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
}

/** canAsk: Die Erlaubnis für Mitteilungen fehlt noch und darf erfragt werden. */
export function useRestPermission() {
  const [canAsk, setCanAsk] = useState(false);
  useEffect(() => {
    if (!supported) return;
    Notifications.getPermissionsAsync()
      .then((p) => setCanAsk(!allowed(p) && p.canAskAgain))
      .catch(() => undefined);
  }, []);
  const ask = useCallback(async (channel: string) => {
    setCanAsk(false);
    try {
      await ensureChannel(channel);
      return allowed(
        await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        }),
      );
    } catch {
      return false;
    }
  }, []);
  return { canAsk, ask };
}
