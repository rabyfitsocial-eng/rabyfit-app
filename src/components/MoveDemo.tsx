import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Segmented } from '@/components/kit';
import { T } from '@/components/ui';
import { FIGURES, type MoveMedia } from '@/lib/figures';
import { haptic } from '@/lib/haptic';
import { moveFor, type Move } from '@/lib/moves';
import { useApp } from '@/state/AppState';
import { palettes, spacing, STAGE } from '@/theme/colors';

const RATIO = 648 / 540;
const VIEWS = ['move', 'front', 'side', 'back'] as const;
/** Auf der Videofläche gelten immer die dunklen Farben, auch im hellen Design */
const ink = palettes.dark;

/**
 * Bewegungsablauf mit der gewählten Trainingsfigur: eine Wiederholung als Schleife, antippen hält an, auf Wunsch halbes Tempo.
 * Bei "Bewegung reduzieren" steht die Figur in der Endposition, bis man sie antippt.
 * views: zusätzlich Start und Ende von vorn, von der Seite und von hinten.
 */
export function MoveDemo({ exerciseId, height = 170, caption = true, views }: { exerciseId: string; height?: number; caption?: boolean; views?: boolean }) {
  const { t, figure } = useApp();
  const move = useMemo(() => moveFor(exerciseId), [exerciseId]);
  const media = FIGURES[figure].moves[exerciseId];
  const [view, setView] = useState<(typeof VIEWS)[number]>('move');
  const [reduce, setReduce] = useState<boolean>();
  const h = Math.round(Math.min(height, (Math.min(useWindowDimensions().width, 480) - spacing.xl * 2) / RATIO));

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => setReduce(false));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);

  if (!move || !media) return null;
  return (
    <View style={{ gap: spacing.md, alignSelf: 'stretch' }}>
      <View style={{ height: h, backgroundColor: STAGE, overflow: 'hidden' }}>
        {view !== 'move' ? (
          <Still source={media[view]} height={h} />
        ) : reduce === undefined ? null : (
          <Loop key={`${figure}${exerciseId}${reduce}`} media={media} move={move} still={reduce} height={h} />
        )}
      </View>
      {views && <Segmented items={VIEWS.map((key) => ({ key, label: t(`demo.views.${key}`) }))} value={view} onChange={setView} />}
      {caption && (
        <T variant="small" faint style={{ textAlign: 'center' }}>
          {move.hold ? t('demo.hold') : t('demo.caption')}
        </T>
      )}
    </View>
  );
}

function Loop({ media, move, still, height }: { media: MoveMedia; move: Move; still: boolean; height: number }) {
  const { t } = useApp();
  const [playing, setPlaying] = useState(!still);
  const [slow, setSlow] = useState(false);
  const player = useVideoPlayer(media.video, (p) => {
    p.loop = true;
    p.muted = true;
    // Musik vom Handy läuft weiter
    p.audioMixingMode = 'mixWithOthers';
  });
  // Erst starten, wenn die Videofläche da ist, sonst passiert im Browser nichts
  useEffect(() => {
    if (!still) {
      player.play();
      return;
    }
    const end = move.hold ? 0 : move.cycleMs / 2000;
    player.currentTime = end;
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status !== 'readyToPlay') return;
      sub.remove();
      if (!player.playing) player.currentTime = end;
    });
    return () => sub.remove();
  }, [player, still, move]);
  const toggle = () => {
    if (playing) player.pause();
    else player.play();
    setPlaying(!playing);
  };
  const tempo = () => {
    haptic.tick();
    player.playbackRate = slow ? 1 : 0.5;
    setSlow(!slow);
  };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={t(playing ? 'demo.pause' : 'demo.play')} onPress={toggle} style={{ flex: 1, alignItems: 'center' }}>
        <VideoView player={player} nativeControls={false} contentFit="contain" surfaceType="textureView" pointerEvents="none" style={{ width: Math.round(height * RATIO), height }} />
        {!playing && (
          <View pointerEvents="none" style={styles.play}>
            <Icon name="play" size={22} color={ink.text} />
          </View>
        )}
      </Pressable>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: slow }} accessibilityLabel={t('demo.slow')} onPress={tempo} hitSlop={8} style={styles.tempo}>
        <T variant="label" style={{ color: slow ? ink.accentText : ink.textMuted }}>
          {t('demo.tempo')} {slow ? '½ ×' : '1 ×'}
        </T>
      </Pressable>
    </>
  );
}

function Still({ source, height }: { source: MoveMedia['front']; height: number }) {
  const { t } = useApp();
  return (
    <>
      <Image source={source} accessible={false} resizeMode="contain" style={{ width: '100%', height: height - 22 }} />
      <View style={{ flexDirection: 'row' }}>
        {(['from', 'to'] as const).map((k) => (
          <T key={k} variant="label" style={{ flex: 1, textAlign: 'center', color: ink.textMuted }}>
            {t(`demo.${k}`)}
          </T>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  play: { position: 'absolute', left: 8, bottom: 8 },
  tempo: { position: 'absolute', right: 0, bottom: 0, minHeight: 36, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
});
