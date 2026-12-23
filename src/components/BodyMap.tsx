import { Image, Pressable, View, type ImageSourcePropType } from 'react-native';

import { muscleAt, type BodyView } from '@/lib/bodyMap';
import { muscleById } from '@/lib/muscles';
import { useApp } from '@/state/AppState';

/**
 * Anatomische Körperkarte. Die Bilder kommen aus tools/anatomie (BodyParts3D, CC BY 4.0) und liegen genau übereinander:
 * Ohne Auswahl ist die Figur farbig. Mit Auswahl wird sie ruhig, und nur die gemeinten Muskeln bleiben farbig.
 */
const FIGURE: Record<BodyView, { color: ImageSourcePropType; calm: ImageSourcePropType; muscles: Record<string, ImageSourcePropType> }> = {
  front: {
    color: require('../../assets/figure/karte/front.webp'),
    calm: require('../../assets/figure/karte/front-ruhig.webp'),
    muscles: {
      neck: require('../../assets/figure/karte/front-neck.webp'),
      deltoids: require('../../assets/figure/karte/front-deltoids.webp'),
      pectorals: require('../../assets/figure/karte/front-pectorals.webp'),
      biceps: require('../../assets/figure/karte/front-biceps.webp'),
      abdominals: require('../../assets/figure/karte/front-abdominals.webp'),
      hip_flexors: require('../../assets/figure/karte/front-hip_flexors.webp'),
      quadriceps: require('../../assets/figure/karte/front-quadriceps.webp'),
    },
  },
  back: {
    color: require('../../assets/figure/karte/back.webp'),
    calm: require('../../assets/figure/karte/back-ruhig.webp'),
    muscles: {
      neck: require('../../assets/figure/karte/back-neck.webp'),
      trapezius_rhomboids: require('../../assets/figure/karte/back-trapezius_rhomboids.webp'),
      deltoids: require('../../assets/figure/karte/back-deltoids.webp'),
      triceps: require('../../assets/figure/karte/back-triceps.webp'),
      latissimus: require('../../assets/figure/karte/back-latissimus.webp'),
      erector_spinae: require('../../assets/figure/karte/back-erector_spinae.webp'),
      gluteals: require('../../assets/figure/karte/back-gluteals.webp'),
      hamstrings: require('../../assets/figure/karte/back-hamstrings.webp'),
      calves: require('../../assets/figure/karte/back-calves.webp'),
    },
  },
};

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
  const { lang, t } = useApp();
  const { color, calm, muscles } = FIGURE[view];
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
          const muscle = muscleAt(view, (at.locationX ?? at.offsetX ?? -width) / width, (at.locationY ?? at.offsetY ?? -height) / height);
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
