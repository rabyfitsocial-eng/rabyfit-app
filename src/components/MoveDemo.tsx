import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { T } from '@/components/ui';
import { figure } from '@/lib/figure';
import { joints, moveFor, poseAt, GROUND, type Move } from '@/lib/moves';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/**
 * Animierter Bewegungsablauf in Seitenansicht mit eigener menschlicher Figur (siehe lib/figure.ts).
 * Läuft nur, solange die Komponente sichtbar ist. Bei "Bewegung reduzieren" steht sie in Pose B.
 */
export function MoveDemo({ exerciseId, color, height = 170, caption = true }: { exerciseId: string; color: string; height?: number; caption?: boolean }) {
  const { t, colors } = useApp();
  const move = useMemo(() => moveFor(exerciseId), [exerciseId]);
  const [ms, setMs] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!move) return;
    if (reduce) {
      // Bewegung reduziert: Endposition stehend zeigen
      setMs(move.hold ? 0 : move.cycleMs / 2);
      return;
    }
    let raf = 0;
    let last = 0;
    const start = Date.now();
    const tick = () => {
      const now = Date.now();
      // ca. 30 Bilder pro Sekunde reichen und schonen den Akku
      if (now - last > 33) {
        last = now;
        setMs(now - start);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [move, reduce]);

  if (!move) return null;
  return (
    <View style={{ gap: spacing.xs, alignItems: 'center' }}>
      <Figure move={move} ms={ms} color={color} line={colors.line} prop={colors.textMuted} height={height} />
      {caption && (
        <T variant="small" faint style={{ textAlign: 'center' }}>
          {move.hold ? t('demo.hold') : t('demo.caption')}
        </T>
      )}
    </View>
  );
}

/** Höchster Punkt des ganzen Ablaufs (Kopf, Hände, Gerät), damit der Ausschnitt nicht springt */
function topOf(move: Move) {
  if (move.prop === 'pullupBar') return 0;
  let y = move.prop === 'chair' ? GROUND - 76 : GROUND - 30;
  for (let i = 0; i <= 16; i++) {
    const j = joints(poseAt(move, (move.cycleMs * i) / 16));
    for (const p of Object.values(j)) y = Math.min(y, p.y - 18);
  }
  return Math.max(0, Math.floor(y));
}

function Figure({ move, ms, color, line, prop, height }: { move: Move; ms: number; color: string; line: string; prop: string; height: number }) {
  const pose = poseAt(move, ms);
  const { hand } = joints(pose);
  const floor = GROUND + 5;
  // Leeren Raum über liegenden und knienden Übungen weglassen
  const top = useMemo(() => topOf(move), [move]);
  const scale = height / 210;
  return (
    <Svg width={200 * scale} height={(210 - top) * scale} viewBox={`0 ${top} 200 ${210 - top}`}>
      <Line x1={6} x2={194} y1={floor + 1} y2={floor + 1} stroke={line} strokeWidth={2} strokeLinecap="round" />
      {move.prop === 'pullupBar' && <Line x1={40} x2={160} y1={14} y2={14} stroke={prop} strokeWidth={5} strokeLinecap="round" />}
      {move.prop === 'chair' && (
        <>
          <Line x1={43} y1={GROUND - 72} x2={43} y2={floor} stroke={prop} strokeWidth={4} strokeLinecap="round" />
          <Line x1={86} y1={GROUND - 24} x2={86} y2={floor} stroke={prop} strokeWidth={4} />
          <Rect x={41} y={GROUND - 27} width={50} height={6} rx={3} fill={prop} />
        </>
      )}
      {move.prop === 'bench' && (
        <>
          <Line x1={42} y1={GROUND - 20} x2={42} y2={floor} stroke={prop} strokeWidth={5} />
          <Line x1={108} y1={GROUND - 20} x2={108} y2={floor} stroke={prop} strokeWidth={5} />
          <Rect x={18} y={GROUND - 24} width={104} height={8} rx={4} fill={prop} />
        </>
      )}
      {figure(pose, move.focus, color).map((s, i) => (
        <Path key={i} d={s.d} fill={s.fill} opacity={s.opacity ?? 1} />
      ))}
      {move.prop === 'dumbbell' && (
        <>
          <Rect x={hand.x - 8} y={hand.y - 1.5} width={16} height={3} fill={prop} />
          <Rect x={hand.x - 11} y={hand.y - 5} width={6} height={10} rx={2} fill={prop} />
          <Rect x={hand.x + 5} y={hand.y - 5} width={6} height={10} rx={2} fill={prop} />
        </>
      )}
      {move.prop === 'bar' && (
        <>
          <Circle cx={hand.x} cy={hand.y} r={12} fill={prop} opacity={0.9} />
          <Circle cx={hand.x} cy={hand.y} r={3} fill={line} />
        </>
      )}
    </Svg>
  );
}
