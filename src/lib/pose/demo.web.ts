import type { CameraPageOptions, PoseFrame, PosePoint } from './cameraPage';
import type { VisionKind } from './rules';

/** ids: gespeicherte Punkte, f: je Bild Zeit, Körperlängen und Punkte hintereinander (x, y, Sichtbarkeit) */
type Stored = { a: number; ids: number[]; f: { t: number; m: [number, number]; p: number[] | null }[] };

/** Im Web liefert require für Dateien die Adresse, je nach Dateiart als Text oder als { uri } */
const VIDEOS: Record<VisionKind, string | { uri: string }> = {
  squat: require('../../../assets/vision-beispiel/squat.mp4'),
  pushup: require('../../../assets/vision-beispiel/pushup.mp4'),
  press: require('../../../assets/vision-beispiel/press.mp4'),
};

function unpack(d: Stored): PoseFrame[] {
  return d.f.map(({ t, m, p }) => {
    let lms: PosePoint[] | null = null;
    if (p) {
      lms = Array.from({ length: 33 }, (): PosePoint => [0, 0, 0]);
      d.ids.forEach((id, i) => (lms![id] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]));
    }
    return { ts: t, a: d.a, m, lms };
  });
}

/** Beispiel: gerenderte Figur, deren Körperpunkte vorab mit derselben Erkennung gemessen wurden. */
export const loadVisionDemo = async (kind: VisionKind): Promise<NonNullable<CameraPageOptions['demo']>> => {
  const data = (await (kind === 'squat'
    ? import('../../../assets/vision-beispiel/squat.json')
    : kind === 'press'
      ? import('../../../assets/vision-beispiel/press.json')
      : import('../../../assets/vision-beispiel/pushup.json'))) as unknown as { default: Stored };
  const file = VIDEOS[kind];
  return { video: new URL(typeof file === 'string' ? file : file.uri, location.href).href, frames: unpack(data.default) };
};
