import type { Ref } from 'react';

/** Befehl an die Kameraseite, siehe window.visionCmd in lib/pose/cameraPage.ts */
export type VisionCommand = { switch?: true; marks?: Record<string, 'ok' | 'hint'> };
export type PoseCameraHandle = { send: (c: VisionCommand) => void };
export type PoseCameraProps = {
  html: string;
  /** Roh-Meldung der Seite (JSON) */
  onMessage: (data: string) => void;
  background: string;
  ref?: Ref<PoseCameraHandle>;
};
