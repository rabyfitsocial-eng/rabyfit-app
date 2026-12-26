import { Image, Pressable, View } from 'react-native';

import { muscleAt, type BodyView } from '@/lib/bodyMap';
import { FIGURES } from '@/lib/figures';
import { muscleById } from '@/lib/muscles';
import { useApp } from '@/state/AppState';

/**
 * Körperkarte. Die Bilder kommen aus tools/mensch und liegen genau übereinander:
 * Ohne Auswahl steht die gewählte Trainingsfigur in Hautfarbe da. Mit Auswahl wird sie grau, und nur die gemeinten Muskeln leuchten rot.
 */
export function BodyMap({
  view,
  selected,
  highlight,
  onSelect,
  height = 420,
}: {
  view: BodyView;
  /** Gewählte Muskelgruppe */
  selected?: string | null;
  /** Stärke 0..1 je Muskel, z. B. Hauptmuskel 1, Hilfsmuskel 0.4 */
  highlight?: Record<string, number>;
  onSelect?: (muscle: string) => void;
  height?: number;
}) {
  const { lang, t, figure } = useApp();
  const { color, calm, muscles } = FIGURES[figure].body[view];
  const width = (height * 480) / 1056;
  const layer = { position: 'absolute', width, height } as const;
  const strength = (id: string) => (selected === id ? 1 : Math.min(1, highlight?.[id] ?? 0));
  // Mit highlight ist die Karte eine Auswertung und bleibt auch dann ruhig, wenn hier kein Muskel gemeint ist
  const marked = !!highlight || (!!selected && selected in muscles);

  return (
    <View style={{ width, height }}>
      <Pressable
        accessible={false}
        disabled={!onSelect}
        onPress={(e) => {
          // Im Browser heißt die Stelle offsetX/offsetY, auf dem Handy locationX/locationY
          const at = e.nativeEvent as typeof e.nativeEvent & { offsetX?: number; offsetY?: number };
          const muscle = muscleAt(figure, view, (at.locationX ?? at.offsetX ?? -width) / width, (at.locationY ?? at.offsetY ?? -height) / height);
          if (muscle) onSelect?.(muscle);
        }}
        style={{ width, height }}
      >
        <View pointerEvents="none" style={{ width, height }}>
          <Image source={marked ? calm : color} style={layer} accessibilityLabel={`${t('bodymap.musclesTitle')}: ${t(`bodymap.${view}`)}`} />
          {Object.entries(muscles).map(([id, source]) =>
            strength(id) > 0 ? <Image key={id} source={source} style={[layer, { opacity: Math.max(0.35, strength(id)) }]} /> : null,
          )}
        </View>
      </Pressable>
      {/* Unsichtbare Liste für Screenreader: jede Muskelgruppe einzeln wählbar */}
      {onSelect && (
        <View style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
          {Object.keys(muscles).map((id) => (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={muscleById(id)?.name[lang] ?? id} onPress={() => onSelect(id)} />
          ))}
        </View>
      )}
    </View>
  );
}
