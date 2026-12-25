import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { LOGO_WHITE } from '@/config/logoSvg';
import { BRAND } from '@/theme/colors';

/** Das Monogramm besteht aus zwei Teilen: Bein und Bogen. Beide kommen direkt aus der Logo-Datei. */
const PARTS = (LOGO_WHITE.match(/ d="([^"]+)"/)?.[1] ?? '').split(/(?<=Z)/).filter(Boolean);
const BOX = LOGO_WHITE.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 824 516';
const W = 150;
const H = (W * 516) / 824;
const FLY = 520;
/** Kürzeste Zeit, die das Monogramm steht */
const SHOWN = 900;

/**
 * Kurzer Start: Die beiden Teile des Monogramms fliegen entlang seiner Schräge zusammen.
 * Die App lädt währenddessen schon darunter. Bei „Bewegung reduzieren“ steht das Logo einfach da.
 */
export function Intro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const reduced = useReducedMotion();
  const [flown, setFlown] = useState(false);
  const bow = useSharedValue(reduced ? 1 : 0);
  const leg = useSharedValue(reduced ? 1 : 0);
  const fade = useSharedValue(1);

  useEffect(() => {
    const to = { duration: FLY, easing: Easing.bezier(0.15, 0.85, 0.2, 1) };
    bow.value = withTiming(1, to);
    leg.value = withDelay(110, withTiming(1, to));
    const id = setTimeout(() => setFlown(true), reduced ? 0 : SHOWN);
    return () => clearTimeout(id);
  }, [bow, leg, reduced]);

  useEffect(() => {
    if (!ready || !flown) return;
    fade.value = withTiming(0, { duration: 220 }, () => scheduleOnRN(onDone));
    // Falls die Animation unterbrochen wird, darf der Start nie hängen bleiben
    const id = setTimeout(onDone, 500);
    return () => clearTimeout(id);
  }, [ready, flown, fade, onDone]);

  const screen = useAnimatedStyle(() => ({ opacity: fade.value }));
  const bowStyle = useAnimatedStyle(() => ({ opacity: bow.value, transform: [{ translateX: -210 * (1 - bow.value) }, { translateY: -125 * (1 - bow.value) }] }));
  const legStyle = useAnimatedStyle(() => ({ opacity: leg.value, transform: [{ translateX: -80 * (1 - leg.value) }, { translateY: 240 * (1 - leg.value) }] }));
  return (
    <Animated.View
      pointerEvents={ready && flown ? 'none' : 'auto'}
      onLayout={() => {
        SplashScreen.hideAsync().catch(() => undefined);
      }}
      style={[StyleSheet.absoluteFill, { backgroundColor: BRAND.brown, alignItems: 'center', justifyContent: 'center' }, screen]}
    >
      <View style={{ width: W, height: H }}>
        {PARTS.map((d, i) => (
          <Animated.View key={i} style={[StyleSheet.absoluteFill, i === 0 ? legStyle : bowStyle]}>
            <Svg width={W} height={H} viewBox={BOX}>
              <Path d={d} fill="#FBF1E2" />
            </Svg>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}
