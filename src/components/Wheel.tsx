import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Slant } from '@/components/kit';
import { T } from '@/components/ui';
import { haptic } from '@/lib/haptic';
import { useApp } from '@/state/AppState';

const ITEM = 40;
const SIDE = 2;

/** Rad zum Drehen. Steht am Anfang auf „Wählen“, damit nichts vorausgewählt ist. */
export function Wheel<K extends string>({ items, value, onChange, empty, label }: { items: { key: K; label: string }[]; value: K | undefined; onChange: (k: K | undefined) => void; empty: string; label: string }) {
  const { colors } = useApp();
  const all = [{ key: undefined, label: empty }, ...items];
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [start] = useState(() => Math.max(0, all.findIndex((i) => i.key === value)));
  const at = useRef(start);
  const [w, setW] = useState(0);
  useEffect(() => {
    // Android beachtet contentOffset beim ersten Bild nicht immer
    const id = setTimeout(() => scroll.current?.scrollTo({ y: start * ITEM, animated: false }), 0);
    return () => clearTimeout(id);
  }, [start]);
  return (
    <View style={{ height: ITEM * (2 * SIDE + 1) }} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {w > 0 && (
        <View style={[styles.window, { width: w - 64 }]}>
          <Slant width={w - 64} height={ITEM} color={colors.surface} />
        </View>
      )}
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: ITEM * SIDE }}
        onScroll={(e) => {
          const i = Math.max(0, Math.min(all.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM)));
          if (i === at.current) return;
          at.current = i;
          haptic.tick();
          onChange(all[i].key);
        }}
      >
        {all.map((it, i) => {
          const on = it.key === value;
          return (
            <Pressable
              key={it.key ?? '-'}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                scroll.current?.scrollTo({ y: i * ITEM });
                at.current = i;
                onChange(it.key);
              }}
              style={{ height: ITEM, alignItems: 'center', justifyContent: 'center' }}
            >
              <T variant={on && it.key ? 'numberSm' : 'body'} muted={!on || !it.key} style={on && it.key ? { fontSize: 20 } : undefined}>
                {it.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { position: 'absolute', left: 32, top: ITEM * SIDE, height: ITEM },
});
