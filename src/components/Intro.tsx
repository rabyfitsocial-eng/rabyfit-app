import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { APP_NAME } from '@/config/brand';
import { LOGO_WHITE } from '@/config/logoSvg';
import { useApp } from '@/state/AppState';
import { BRAND, font, spacing } from '@/theme/colors';

/** Das Monogramm besteht aus zwei Teilen: Bein und Bogen. Beide kommen direkt aus der Logo-Datei. */
const PARTS = (LOGO_WHITE.match(/ d="([^"]+)"/)?.[1] ?? '').split(/(?<=Z)/).filter(Boolean);
const BOX = LOGO_WHITE.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 824 516';
const CREAM = '#FBF1E2';
const W = 92;
const H = (W * 516) / 824;
const GAP = 14;
/** Allein in der Mitte steht das Monogramm etwas größer */
const SOLO = 1.5;
/** Größe des Logos in der Kopfzeile der App */
const HEAD = 34 / W;
const JOIN = 480;
const OPEN = 560;
const HOLD = 420;
const FLY = 480;
const LETTERS = [...APP_NAME];
const out = Easing.bezier(0.15, 0.85, 0.2, 1);

/**
 * Start der App: Die zwei Teile des Monogramms fliegen zusammen, es zieht nach links und lässt den Namen hinter sich stehen,
 * dann gleitet es an seinen Platz in der Kopfzeile, während die App erscheint. Geladen wird währenddessen schon darunter.
 * Bei „Bewegung reduzieren“ steht das Logo mit Namen einfach da und blendet aus.
 */
export function Intro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { scheme } = useApp();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const [joined, setJoined] = useState(false);
  const bow = useSharedValue(reduced ? 1 : 0);
  const leg = useSharedValue(reduced ? 1 : 0);
  const open = useSharedValue(reduced ? 1 : 0);
  const fly = useSharedValue(0);
  const fade = useSharedValue(1);
  /** Breite des Namens, erst bekannt, wenn die Schrift geladen ist */
  const word = useSharedValue(0);

  useEffect(() => {
    bow.value = withTiming(1, { duration: JOIN, easing: out });
    leg.value = withDelay(90, withTiming(1, { duration: JOIN, easing: out }));
    const id = setTimeout(() => setJoined(true), JOIN);
    return () => clearTimeout(id);
  }, [bow, leg]);

  useEffect(() => {
    if (!ready || !joined) return;
    const done = () => scheduleOnRN(onDone);
    if (reduced) fade.value = withDelay(HOLD, withTiming(0, { duration: 220 }, done));
    else {
      open.value = withTiming(1, { duration: OPEN, easing: Easing.inOut(Easing.cubic) });
      fly.value = withDelay(OPEN + HOLD, withTiming(1, { duration: FLY, easing: Easing.inOut(Easing.cubic) }, done));
    }
    // Falls die Animation unterbrochen wird, darf der Start nie hängen bleiben
    const id = setTimeout(onDone, OPEN + HOLD + FLY + 400);
    return () => clearTimeout(id);
  }, [ready, joined, reduced, open, fly, fade, onDone]);

  // Weg von der Bildmitte zum Logo in der Kopfzeile
  const toX = spacing.xl + (W * HEAD) / 2 - size.width / 2;
  const toY = insets.top + 24 - size.height / 2;

  const screen = useAnimatedStyle(() => ({ opacity: fade.value }));
  const back = useAnimatedStyle(() => ({ opacity: interpolate(fly.value, [0.6, 1], [1, 0], 'clamp') }));
  const mark = useAnimatedStyle(() => {
    const aside = (-(word.value + GAP) / 2) * open.value;
    return {
      // Ganz am Ende übernimmt das Logo der App darunter
      opacity: interpolate(fly.value, [0.94, 1], [1, 0], 'clamp'),
      transform: [
        { translateX: aside + (toX - aside) * fly.value },
        { translateY: toY * fly.value },
        { rotate: `${-14 * Math.sin(Math.PI * open.value)}deg` },
        { scale: (SOLO + (1 - SOLO) * open.value) * (1 + (HEAD - 1) * fly.value) },
      ],
    };
  });
  const name = useAnimatedStyle(() => ({
    opacity: interpolate(fly.value, [0, 0.35], [1, 0], 'clamp'),
    transform: [{ translateX: (W + GAP) / 2 - 40 * fly.value }],
  }));
  const bowStyle = useAnimatedStyle(() => ({ opacity: bow.value, transform: [{ translateX: -150 * (1 - bow.value) }, { translateY: -90 * (1 - bow.value) }] }));
  const legStyle = useAnimatedStyle(() => ({ opacity: leg.value, transform: [{ translateX: -55 * (1 - leg.value) }, { translateY: 165 * (1 - leg.value) }] }));
  const light = useAnimatedStyle(() => ({ opacity: scheme === 'dark' ? 1 : interpolate(fly.value, [0.6, 0.9], [1, 0], 'clamp') }));
  const dark = useAnimatedStyle(() => ({ opacity: scheme === 'dark' ? 0 : interpolate(fly.value, [0.6, 0.9], [0, 1], 'clamp') }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ width, height });
        SplashScreen.hideAsync().catch(() => undefined);
      }}
      style={[StyleSheet.absoluteFill, styles.center, screen]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BRAND.brown }, back]} />
      {ready && (
        <Animated.View
          onLayout={(e) => {
            word.value = e.nativeEvent.layout.width;
          }}
          style={[styles.word, name]}
        >
          {LETTERS.map((l, i) => (
            <Letter key={i} letter={l} at={i / LETTERS.length} open={open} />
          ))}
        </Animated.View>
      )}
      <Animated.View style={[{ position: 'absolute', width: W, height: H }, mark]}>
        <Animated.View style={[StyleSheet.absoluteFill, light]}>
          {PARTS.map((d, i) => (
            <Animated.View key={i} style={[StyleSheet.absoluteFill, i === 0 ? legStyle : bowStyle]}>
              <Shape parts={[d]} color={CREAM} />
            </Animated.View>
          ))}
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, dark]}>
          <Shape parts={PARTS} color="#24150E" />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** Größer gezeichnet als gezeigt, damit das Monogramm auch allein in der Mitte scharf ist */
function Shape({ parts, color }: { parts: string[]; color: string }) {
  return (
    <View style={{ width: W * SOLO, height: H * SOLO, marginLeft: (W - W * SOLO) / 2, marginTop: (H - H * SOLO) / 2, transform: [{ scale: 1 / SOLO }] }}>
      <Svg width={W * SOLO} height={H * SOLO} viewBox={BOX}>
        {parts.map((d) => (
          <Path key={d.length} d={d} fill={color} />
        ))}
      </Svg>
    </View>
  );
}

/** Ein Buchstabe kippt hinter dem Monogramm hervor, die hinteren zuerst: An ihnen zieht es zuerst vorbei. */
function Letter({ letter, at, open }: { letter: string; at: number; open: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = interpolate(open.value, [0.12 + 0.4 * (1 - at), 0.55 + 0.4 * (1 - at)], [0, 1], 'clamp');
    return { opacity: p, transform: [{ translateX: -34 * (1 - p) }, { translateY: -10 * (1 - p) }, { rotate: `${-26 * (1 - p)}deg` }] };
  });
  return <Animated.Text style={[styles.letter, style]}>{letter}</Animated.Text>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  word: { position: 'absolute', flexDirection: 'row' },
  letter: { ...font.hero, fontSize: 32, lineHeight: 40, letterSpacing: 0.5, color: CREAM },
});
