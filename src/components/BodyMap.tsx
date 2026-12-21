import { Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { muscleById } from '@/lib/muscles';
import { useApp } from '@/state/AppState';

/**
 * Eigene 2D-Körperkarte (Vorder- und Rückseite). Jede Fläche trägt eine feste Muskel-Kennung aus lib/muscles.ts.
 * Gezeichnet für eine linke Körperhälfte und gespiegelt. Später austauschbar gegen eine realistischere Figur.
 */
export type BodyView = 'front' | 'back';

type Shape =
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rot?: number }
  | { kind: 'path'; d: string }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number };

/** Muskelflächen der linken Bildhälfte (x < 100), werden gespiegelt */
const FRONT: Record<string, Shape[]> = {
  neck: [{ kind: 'rect', x: 91, y: 54, w: 9, h: 18, r: 3 }],
  deltoids: [{ kind: 'ellipse', cx: 63, cy: 88, rx: 12, ry: 15, rot: 20 }],
  pectorals: [{ kind: 'path', d: 'M99 80 L75 82 Q66 94 70 110 Q84 120 99 114 Z' }],
  biceps: [{ kind: 'ellipse', cx: 56, cy: 128, rx: 8, ry: 19, rot: 10 }],
  abdominals: [
    { kind: 'rect', x: 86, y: 119, w: 13, h: 70, r: 5 },
    { kind: 'path', d: 'M84 122 L74 120 Q70 150 76 180 L84 186 Z' },
  ],
  hip_flexors: [{ kind: 'path', d: 'M80 194 L97 204 L92 222 L78 210 Z' }],
  quadriceps: [{ kind: 'path', d: 'M74 214 Q66 256 74 300 L95 300 Q100 260 96 226 L88 222 Z' }],
};

const BACK: Record<string, Shape[]> = {
  neck: [{ kind: 'rect', x: 91, y: 54, w: 9, h: 14, r: 3 }],
  trapezius_rhomboids: [{ kind: 'path', d: 'M100 62 L92 66 L72 80 L84 96 L90 126 L100 136 Z' }],
  deltoids: [{ kind: 'ellipse', cx: 63, cy: 88, rx: 12, ry: 15, rot: 20 }],
  triceps: [{ kind: 'ellipse', cx: 56, cy: 128, rx: 8, ry: 19, rot: 10 }],
  latissimus: [{ kind: 'path', d: 'M82 100 Q70 128 76 160 L90 178 L91 138 Z' }],
  erector_spinae: [{ kind: 'rect', x: 92, y: 140, w: 7, h: 52, r: 3 }],
  gluteals: [{ kind: 'ellipse', cx: 85, cy: 214, rx: 15, ry: 17 }],
  hamstrings: [{ kind: 'path', d: 'M72 234 Q68 268 75 300 L95 300 Q99 268 97 236 Z' }],
  calves: [{ kind: 'ellipse', cx: 83, cy: 338, rx: 10, ry: 26 }],
};

export const BODY_MAP_MUSCLES: Record<BodyView, string[]> = { front: Object.keys(FRONT), back: Object.keys(BACK) };

/** Grundfigur (Silhouette) der linken Hälfte */
const BASE_LEFT = [
  'M100 66 L86 68 Q70 72 58 80 Q48 90 50 108 L44 150 L38 206 Q36 214 42 214 L48 210 L58 152 L66 120 L70 132 L68 196 Q62 220 68 250 L70 300 L72 330 Q70 360 74 392 L72 412 Q70 420 82 420 L92 418 L90 392 Q94 360 94 330 L96 300 L98 232 L100 228 Z',
];

function ShapeEl({ s, fill, stroke }: { s: Shape; fill: string; stroke: string }) {
  if (s.kind === 'ellipse')
    return <Ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={fill} stroke={stroke} strokeWidth={1} transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined} />;
  if (s.kind === 'rect') return <Rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} fill={fill} stroke={stroke} strokeWidth={1} />;
  return <Path d={s.d} fill={fill} stroke={stroke} strokeWidth={1} />;
}

export function BodyMap({
  view,
  selected,
  highlight,
  color,
  onSelect,
  height = 420,
}: {
  view: BodyView;
  /** Gewählte Muskelgruppe (kräftig) */
  selected?: string | null;
  /** Stärke 0..1 je Muskel, z. B. Hauptmuskel 1, Hilfsmuskel 0.45 */
  highlight?: Record<string, number>;
  color: string;
  onSelect?: (muscle: string) => void;
  height?: number;
}) {
  const { colors, lang, t } = useApp();
  const shapes = view === 'front' ? FRONT : BACK;
  const base = colors.surfaceAlt;
  const idle = colors.textFaint + '66';
  const width = (height * 200) / 440;

  const fillFor = (id: string) => {
    if (selected === id) return color;
    const h = highlight?.[id];
    if (h) return color + Math.round(Math.max(0.25, Math.min(1, h)) * 255).toString(16).padStart(2, '0');
    return idle;
  };

  const half = (mirror: boolean) => (
    <G transform={mirror ? 'translate(200,0) scale(-1,1)' : undefined}>
      {BASE_LEFT.map((d, i) => (
        <Path key={i} d={d} fill={base} />
      ))}
      {Object.entries(shapes).map(([id, list]) => (
        <G key={id} onPress={onSelect ? () => onSelect(id) : undefined}>
          {list.map((s, i) => (
            <ShapeEl key={i} s={s} fill={fillFor(id)} stroke={colors.bg} />
          ))}
        </G>
      ))}
    </G>
  );

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={width} height={height} viewBox="0 0 200 440" accessibilityLabel={`${t('bodymap.musclesTitle')}: ${t(`bodymap.${view}`)}`}>
        <Circle cx={100} cy={34} r={20} fill={base} />
        {half(false)}
        {half(true)}
      </Svg>
      {/* Unsichtbare Liste für Screenreader: jede Muskelgruppe einzeln wählbar */}
      {onSelect && (
        <View style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
          {Object.keys(shapes).map((id) => (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={muscleById(id)?.name[lang] ?? id} onPress={() => onSelect(id)} />
          ))}
        </View>
      )}
    </View>
  );
}
