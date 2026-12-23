import { LinearGradient } from 'expo-linear-gradient';
import { Image, useWindowDimensions, View } from 'react-native';

import { useApp } from '@/state/AppState';

/** Anatomische Figur aus tools/anatomie (BodyParts3D, CC BY 4.0). Freigestellt, passt auf hell und dunkel. */
const SOURCE = {
  back: require('../../assets/figure/anatomie-ruecken.webp'),
  torso: require('../../assets/figure/anatomie-oberkoerper.webp'),
  legs: require('../../assets/figure/anatomie-beine.webp'),
};

/**
 * Figur hinter dem Seiteninhalt. Alle Maße relativ zur Seitenbreite, damit der Ausschnitt auf jedem Handy gleich ist.
 * Unten läuft das Bild in den Hintergrund aus, damit Text darauf lesbar bleibt.
 */
export function FigureHero({
  figure,
  width,
  left,
  top,
  textAt,
}: {
  figure: keyof typeof SOURCE;
  width: number;
  left: number;
  top: number;
  /** Abstand in Pixeln bis zum Text. Ab dort ist das Bild fast ausgeblendet. */
  textAt: number;
}) {
  const { colors, scheme } = useApp();
  // Auf Tablets nicht endlos mitwachsen
  const w = Math.min(useWindowDimensions().width, 480);
  const img = width * w;
  const height = textAt + 170;
  // Die Figur ist dunkel: Auf hellem Grund muss sie hinter dem Text stärker verschwinden
  const veil = scheme === 'dark' ? 'A6' : 'F2';
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, height, overflow: 'hidden' }}
    >
      <Image source={SOURCE[figure]} style={{ position: 'absolute', width: img, height: (img * 4) / 3, left: left * w, top: top * w }} />
      <LinearGradient
        colors={[`${colors.bg}00`, `${colors.bg}${veil}`, colors.bg]}
        locations={[0, (textAt * 0.45) / (height - textAt * 0.55), 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: textAt * 0.55, bottom: 0 }}
      />
      {/* Oben angeschnittene Figur läuft weich in die Kopfzeile aus */}
      {top < -0.2 && <LinearGradient colors={[colors.bg, `${colors.bg}00`]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56 }} />}
    </View>
  );
}
