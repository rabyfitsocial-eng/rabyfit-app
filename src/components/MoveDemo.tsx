import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';

import { T } from '@/components/ui';
import { joints, moveFor, poseAt, GROUND, type Move, type Segment } from '@/lib/moves';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/**
 * Animierter Bewegungsablauf in Seitenansicht. Eigene, vereinfachte Figur.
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
      <Figure move={move} ms={ms} color={color} body={colors.text} far={colors.textFaint} line={colors.line} prop={colors.textMuted} height={height} />
      {caption && (
        <T variant="small" faint style={{ textAlign: 'center' }}>
          {move.hold ? t('demo.hold') : t('demo.caption')}
        </T>
      )}
    </View>
  );
}

function Figure({
  move,
  ms,
  color,
  body,
  far,
  line,
  prop,
  height,
}: {
  move: Move;
  ms: number;
  color: string;
  body: string;
  far: string;
  line: string;
  prop: string;
  height: number;
}) {
  const j = joints(poseAt(move, ms));
  const hi = (s: Segment) => (move.focus.includes(s) ? color : body);
  const W = 9;
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }, c: string, w = W) => (
    <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <Svg width={height * (200 / 210)} height={height} viewBox="0 0 200 210">
      <Line x1={6} x2={194} y1={GROUND + 5} y2={GROUND + 5} stroke={line} strokeWidth={2} strokeLinecap="round" />
      {move.prop === 'pullupBar' && <Line x1={40} x2={160} y1={14} y2={14} stroke={prop} strokeWidth={5} strokeLinecap="round" />}
      {move.prop === 'chair' && (
        <>
          <Rect x={46} y={GROUND - 42} width={46} height={7} rx={3} fill={prop} opacity={0.6} />
          <Line x1={50} y1={GROUND - 36} x2={50} y2={GROUND + 4} stroke={prop} strokeWidth={4} opacity={0.6} />
          <Line x1={88} y1={GROUND - 36} x2={88} y2={GROUND + 4} stroke={prop} strokeWidth={4} opacity={0.6} />
        </>
      )}
      {move.prop === 'bench' && <Rect x={20} y={GROUND - 26} width={120} height={8} rx={4} fill={prop} opacity={0.6} />}
      {/* hinteres Bein */}
      <G opacity={0.55}>
        {seg(j.hip, j.knee2, far)}
        {seg(j.knee2, j.ankle2, far)}
        {seg(j.ankle2, j.toe2, far, 6)}
      </G>
      {/* Rumpf, vorderes Bein, Kopf */}
      {seg(j.ankle, j.toe, body, 6)}
      {seg(j.ankle, j.knee, hi('shin'))}
      {seg(j.knee, j.hip, hi('thigh'), 11)}
      {seg(j.hip, j.shoulder, hi('torso'), 13)}
      <Circle cx={j.head.x} cy={j.head.y} r={10} fill={body} />
      {/* Arm */}
      {seg(j.shoulder, j.elbow, hi('arm'), 8)}
      {seg(j.elbow, j.hand, hi('arm'), 7)}
      {move.prop === 'dumbbell' && <Rect x={j.hand.x - 9} y={j.hand.y - 4} width={18} height={8} rx={3} fill={prop} />}
      {move.prop === 'bar' && (
        <>
          <Line x1={j.hand.x - 2} y1={j.hand.y - 12} x2={j.hand.x + 2} y2={j.hand.y + 12} stroke={prop} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={j.hand.x} cy={j.hand.y} r={11} fill="none" stroke={prop} strokeWidth={4} />
        </>
      )}
    </Svg>
  );
}

