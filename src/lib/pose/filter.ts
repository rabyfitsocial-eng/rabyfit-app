/**
 * Stabilere Erkennung: Glättung der Körperpunkte und eine ruhige Qualitäts-Ampel.
 * Reine Rechenregeln, testbar ohne Kamera.
 */
import type { Quality, QualityReason } from './quality';
import type { Landmark } from './squat';

/**
 * Exponentielle Glättung je Punkt. alpha = Anteil des neuen Bildes (0..1).
 * Große Sprünge (z. B. Person läuft ins Bild) werden direkt übernommen.
 */
export function smoothLandmarks(prev: Landmark[] | null, next: Landmark[], alpha = 0.6, jump = 0.15): Landmark[] {
  if (!prev || prev.length !== next.length) return next;
  return next.map((p, i) => {
    const q = prev[i];
    if (Math.hypot(p.x - q.x, p.y - q.y) > jump) return p;
    return { x: q.x + alpha * (p.x - q.x), y: q.y + alpha * (p.y - q.y), visibility: p.visibility };
  });
}

export type StableQuality = { shown: Quality; reason: QualityReason; candidate: Quality; count: number };

export const initialStable = (): StableQuality => ({ shown: 'none', reason: 'noPerson', candidate: 'none', count: 0 });

/**
 * Ampel wechselt erst, wenn der neue Zustand `frames` Bilder hintereinander gilt.
 * Ausnahme: Verschlechterung auf „keine Erkennung“ gilt nach der halben Zeit (lieber vorsichtig).
 */
export function stabilize(st: StableQuality, q: Quality, reason: QualityReason, frames = 5): StableQuality {
  if (q === st.shown) return { ...st, reason, candidate: q, count: 0 };
  const count = q === st.candidate ? st.count + 1 : 1;
  const need = q === 'none' ? Math.ceil(frames / 2) : frames;
  if (count >= need) return { shown: q, reason, candidate: q, count: 0 };
  return { ...st, candidate: q, count };
}
