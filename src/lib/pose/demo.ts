import type { CameraPageOptions } from './cameraPage';
import type { VisionKind } from './rules';

/** Beispiel ohne Kamera gibt es nur im Browser, siehe demo.web.ts */
export const loadVisionDemo: ((kind: VisionKind) => Promise<NonNullable<CameraPageOptions['demo']>>) | null = null;
