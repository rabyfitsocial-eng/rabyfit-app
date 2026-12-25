import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/lib/haptic';
import { useApp } from '@/state/AppState';
import { SLANT } from '@/theme/colors';

const THUMB = { w: 24, h: 28 };

/** Schieberegler mit festen Stufen. Ohne Wert steht der Griff blass in der Mitte, damit nichts vorausgewählt wirkt. */
export function StepSlider({ values, value, onChange, label }: { values: readonly number[]; value: number | undefined; onChange: (v: number) => void; label: string }) {
  const { colors } = useApp();
  const [w, setW] = useState(0);
  const at = value === undefined ? -1 : values.indexOf(value);
  const usable = Math.max(1, w - THUMB.w);
  const share = at < 0 ? 0.5 : at / (values.length - 1);
  const x = share * usable;

  // Beim schnellen Ziehen kommen Bewegungen an, bevor neu gezeichnet ist
  const latest = useRef(value);
  latest.current = value;
  const pick = (px: number) => {
    const i = Math.max(0, Math.min(values.length - 1, Math.round(((px - THUMB.w / 2) / usable) * (values.length - 1))));
    if (values[i] === latest.current) return;
    latest.current = values[i];
    haptic.tick();
    onChange(values[i]);
  };
  // Senkrechtes Wischen rollt weiter die Seite
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      scheduleOnRN(pick, e.x);
    })
    // Die Stelle beim Loslassen zählt, auch wenn die letzte Bewegung nicht gemeldet wurde
    .onEnd((e, success) => {
      if (success) scheduleOnRN(pick, e.x);
    });
  // Nur echtes Antippen zählt. Wer senkrecht wischt, will rollen oder die Seite schließen und ändert keinen Wert.
  const tap = Gesture.Tap()
    .maxDistance(8)
    .maxDuration(400)
    .onEnd((e, success) => {
      if (success) scheduleOnRN(pick, e.x);
    });
  const step = (d: number) => {
    const i = at < 0 ? Math.floor(values.length / 2) : Math.max(0, Math.min(values.length - 1, at + d));
    if (values[i] !== value) onChange(values[i]);
  };

  const lean = THUMB.h * SLANT;
  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: values[0], max: values[values.length - 1], now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={styles.box}
      >
        <View style={{ height: 5, backgroundColor: colors.raised }}>
          <View style={{ height: 5, width: at < 0 ? 0 : x + THUMB.w / 2, backgroundColor: colors.accent }} />
        </View>
        {/* Kerben zeigen die Stufen */}
        {w > 0 &&
          values.map((v, i) => (
            <View key={v} style={{ position: 'absolute', top: 30, left: THUMB.w / 2 + (i / (values.length - 1)) * usable - 0.5, width: 1, height: 5, backgroundColor: colors.rule }} />
          ))}
        {w > 0 && (
          <View pointerEvents="none" style={{ position: 'absolute', left: x, top: 8, width: THUMB.w, height: THUMB.h }}>
            <Svg width={THUMB.w} height={THUMB.h}>
              <Path d={`M${lean} 1H${THUMB.w - 1}L${THUMB.w - lean} ${THUMB.h - 1}H1Z`} fill={at < 0 ? colors.surface : colors.text} stroke={at < 0 ? colors.textMuted : colors.text} strokeWidth={1.3} />
            </Svg>
          </View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  box: { height: 44, justifyContent: 'center' },
});
