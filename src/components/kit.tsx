import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { FIGURE_IDS, FIGURE_NAMES, type Figure } from '@/lib/figure';
import { FIGURES } from '@/lib/figures';
import { haptic } from '@/lib/haptic';
import { useApp } from '@/state/AppState';
import { SLANT } from '@/theme/colors';

const ease = { duration: 420, easing: Easing.out(Easing.cubic) };

/** Schräges Feld mit der Neigung des R-Logos. Als Svg, weil Android `skewX` nicht zuverlässig zeichnet. */
export function Slant({ width, height, color, stroke }: { width: number; height: number; color: string; stroke?: string }) {
  const lean = height * SLANT;
  const e = stroke ? 0.6 : 0;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={`M${lean} ${e}H${width - e}L${width - lean} ${height - e}H${e}Z`} fill={color} stroke={stroke} strokeWidth={stroke ? 1.2 : 0} />
    </Svg>
  );
}

const ACircle = Animated.createAnimatedComponent(Circle);

/** Dezenter Fortschrittsring */
export function Ring({ progress, size, width, children, label }: { progress: number; size: number; width: number; children?: ReactNode; label?: string }) {
  const { colors } = useApp();
  const reduced = useReducedMotion();
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const v = useSharedValue(reduced ? p : 0);
  useEffect(() => {
    v.value = reduced ? p : withTiming(p, ease);
  }, [p, reduced, v]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - v.value) }));
  const at = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: width } as const;
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle {...at} stroke={colors.raised} />
        {/* Bei 0 bliebe sonst auf manchen Geräten ein Punkt stehen */}
        {p > 0 && <ACircle {...at} stroke={colors.accent} strokeDasharray={`${c} ${c}`} animatedProps={animated} />}
      </Svg>
      {children}
    </View>
  );
}

/** Umschalter mit gleitendem schrägem Feld */
export function Segmented<K extends string>({ items, value, onChange }: { items: { key: K; label: string }[]; value: K | undefined; onChange: (k: K) => void }) {
  const { colors } = useApp();
  const [w, setW] = useState(0);
  const cell = w / items.length;
  const at = items.findIndex((i) => i.key === value);
  const x = useSharedValue(Math.max(0, at) * cell);
  useEffect(() => {
    if (at >= 0) x.value = withTiming(at * cell, { duration: 200, easing: Easing.out(Easing.cubic) });
  }, [at, cell, x]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" onLayout={(e) => setW(e.nativeEvent.layout.width - 6)} style={[styles.seg, { backgroundColor: colors.surface }]}>
      {w > 0 && at >= 0 && (
        <Animated.View style={[{ position: 'absolute', left: 3, top: 3, width: cell, height: 36 }, move]}>
          <Slant width={cell} height={36} color={colors.text} />
        </Animated.View>
      )}
      {items.map((i) => {
        const on = i.key === value;
        return (
          <Pressable
            key={i.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={i.label}
            onPress={() => {
              if (!on) haptic.tick();
              onChange(i.key);
            }}
            style={{ flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' }}
          >
            <T variant="chip" numberOfLines={1} style={{ color: on ? colors.bg : colors.textMuted, fontSize: 14 }}>
              {i.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Kleines Bild der Übung mit angeschnittener Ecke */
export function ExerciseThumb({ id, width: fixed = 60, height = 60, raised, fluid }: { id: string; width?: number; height?: number; /** Auf einer Fläche oder in einer Seite von unten */ raised?: boolean; /** Nimmt die ganze verfügbare Breite */ fluid?: boolean }) {
  const { colors, figure } = useApp();
  const [measured, setMeasured] = useState(0);
  const width = fluid ? measured : fixed;
  const img = FIGURES[figure].thumbs[id];
  const cut = 17;
  const box = { w: width - 8, h: height - 8 };
  const h = img ? Math.min(box.h, box.w / img.ratio) : 0;
  return (
    <View onLayout={fluid ? (e) => setMeasured(e.nativeEvent.layout.width) : undefined} style={{ width: fluid ? '100%' : width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={`M0 0H${width}V${height - cut}L${width - cut * SLANT} ${height}H0Z`} fill={raised ? colors.raised : colors.surface} />
      </Svg>
      {!img && <Icon name="training" color={colors.textMuted} />}
      {img && h > 0 && <Image source={img.source} accessible={false} style={{ height: h, width: h * img.ratio }} />}
    </View>
  );
}

/** Große Figur zum Training. Aufrechte stehen angeschnitten im Bild, alle anderen passen ganz hinein. */
export function HeroFigure({ ids, width, height }: { ids: string[]; width: number; height: number }) {
  const { heroes, thumbs } = FIGURES[useApp().figure];
  const id = ids.find((i) => heroes[i]?.tall) ?? ids.find((i) => heroes[i]) ?? ids.find((i) => thumbs[i]);
  if (!id) return null;
  // Ohne großes Bild: Endhaltung aus dem Bewegungsablauf
  const { source, ratio, tall } = heroes[id] ?? { ...thumbs[id], tall: false };
  const h = tall ? Math.min(height * 1.95, (width * 0.8) / ratio) : Math.min(height - 12, width / ratio);
  return (
    <View pointerEvents="none" style={{ width, height, overflow: 'hidden' }}>
      <Image source={source} accessible={false} style={{ position: 'absolute', right: 0, top: tall ? 10 : height - h, height: h, width: h * ratio }} />
    </View>
  );
}

/** Wahl der Trainingsfigur. Nichts ist vorausgewählt, solange value fehlt. */
export function FigurePicker({ value, onChange, height }: { value: Figure | undefined; onChange: (f: Figure) => void; height: number }) {
  const { colors } = useApp();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
      {FIGURE_IDS.map((f) => {
        const on = f === value;
        const { source, ratio } = FIGURES[f].standing;
        const h = height - 62;
        return (
          <Pressable
            key={f}
            accessibilityRole="radio"
            accessibilityLabel={FIGURE_NAMES[f]}
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) haptic.tick();
              onChange(f);
            }}
            style={({ pressed }) => ({ flex: 1, height, paddingTop: 12, alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 3, borderBottomColor: on ? colors.accent : colors.surface, opacity: pressed ? 0.85 : 1 })}
          >
            <Image source={source} accessible={false} style={{ height: h, width: h * ratio }} />
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T variant="h3">{FIGURE_NAMES[f]}</T>
              {on && <Icon name="check" size={18} color={colors.accentText} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', padding: 3, height: 42 },
});
