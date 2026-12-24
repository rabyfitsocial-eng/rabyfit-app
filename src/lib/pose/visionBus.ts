/**
 * Übergabe vom Kamera-Bildschirm zurück ins Training (gezählte Wiederholungen für einen Satz).
 * Bleibt im Speicher, nichts wird gesendet.
 */
export type VisionHandoff = {
  exerciseId: string;
  setIndex: number;
  reps: number;
  /** Herkunft: Kamera. Gewicht wird nie allein wegen der Kamera erhöht. */
  source?: "camera";
};

let pending: VisionHandoff | null = null;
const listeners = new Set<(h: VisionHandoff) => void>();

export function publishVision(h: VisionHandoff) {
  pending = h;
  listeners.forEach((l) => l(h));
}

export function takeVision(): VisionHandoff | null {
  const h = pending;
  pending = null;
  return h;
}

export function onVision(l: (h: VisionHandoff) => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
