import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Image, useWindowDimensions, View } from 'react-native';

import { T } from '@/components/ui';
import { frameAt, moveFor, SHEET } from '@/lib/moves';
import { MOVE_SHEETS } from '@/lib/moveSheets';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/**
 * Animierter Bewegungsablauf mit der anatomischen Figur. Je Übung gibt es ein Sammelbild mit allen Schritten
 * (gerendert mit tools/anatomie), gezeigt wird immer nur ein Feld davon.
 * Bei "Bewegung reduzieren" steht die Figur in der Endposition.
 */
export function MoveDemo({ exerciseId, height = 170, caption = true }: { exerciseId: string; height?: number; caption?: boolean }) {
  const { t } = useApp();
  const move = useMemo(() => moveFor(exerciseId), [exerciseId]);
  const sheet = MOVE_SHEETS[exerciseId];
  const [frame, setFrame] = useState(0);
  const [reduce, setReduce] = useState(false);
  const maxWidth = Math.min(useWindowDimensions().width, 480) - spacing.xl * 2;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!move) return;
    if (reduce) {
      setFrame(move.hold ? 0 : SHEET.frames - 1);
      return;
    }
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      // Gleiches Feld wie vorher: React zeichnet dann nicht neu
      setFrame(frameAt(move, Date.now() - start));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [move, reduce]);

  if (!move || !sheet) return null;
  const scale = Math.min(height / sheet.h, maxWidth / sheet.w);
  // Ganze Pixel, sonst schaut am Rand das Nachbarfeld herein
  const w = Math.floor(sheet.w * scale);
  const h = Math.floor(sheet.h * scale);
  return (
    <View style={{ gap: spacing.sm, alignItems: 'center' }}>
      <View style={{ width: w, height: h, overflow: 'hidden' }}>
        <Image
          source={sheet.source}
          accessible={false}
          style={{
            position: 'absolute',
            width: w * SHEET.cols,
            height: h * (SHEET.frames / SHEET.cols),
            left: -(frame % SHEET.cols) * w,
            top: -Math.floor(frame / SHEET.cols) * h,
          }}
        />
      </View>
      {caption && (
        <T variant="small" faint style={{ textAlign: 'center' }}>
          {move.hold ? t('demo.hold') : t('demo.caption')}
        </T>
      )}
    </View>
  );
}
