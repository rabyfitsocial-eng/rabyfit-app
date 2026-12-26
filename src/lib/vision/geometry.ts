/**
 * Geometrie für RABYFIT Vision: rechnet in echten Bildproportionen und gibt bei ungültigen Werten null zurück.
 *
 * MediaPipe liefert x und y jeweils von 0 bis 1, auch wenn das Bild nicht quadratisch ist. Ein Winkel aus diesen
 * Werten ist verzerrt (z. B. 4:3-Bild: waagerechte Strecken zu kurz). Darum wird x mit dem Seitenverhältnis
 * (Breite / Höhe) multipliziert, bevor gerechnet wird.
 */
export type Pt = { x: number; y: number; visibility?: number };

/** Kleinste Segmentlänge (Anteil der Bildhöhe), unter der kein Winkel berechnet wird */
export const MIN_SEGMENT = 0.01;

export const toImage = (p: Pt, aspect: number): Pt => ({
  x: p.x * aspect,
  y: p.y,
  visibility: p.visibility,
});

const finite = (n: number) => Number.isFinite(n);

/** Winkel bei b zwischen a–b–c in Grad (0..180). null, wenn ein Segment zu kurz oder ein Wert ungültig ist. */
export function safeAngle(a: Pt, b: Pt, c: Pt): number | null {
  const v1x = a.x - b.x,
    v1y = a.y - b.y,
    v2x = c.x - b.x,
    v2y = c.y - b.y;
  const l1 = Math.hypot(v1x, v1y),
    l2 = Math.hypot(v2x, v2y);
  if (!finite(l1) || !finite(l2) || l1 < MIN_SEGMENT || l2 < MIN_SEGMENT)
    return null;
  const cos = (v1x * v2x + v1y * v2y) / (l1 * l2);
  if (!finite(cos)) return null;
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** Neigung der Strecke unten→oben zur Senkrechten in Grad (0 = senkrecht). Bild-y wächst nach unten. */
export function inclineFromVertical(lower: Pt, upper: Pt): number | null {
  const dx = Math.abs(upper.x - lower.x),
    dy = lower.y - upper.y;
  if (Math.hypot(dx, dy) < MIN_SEGMENT) return null;
  return (Math.atan2(dx, dy) * 180) / Math.PI; // dy < 0 (oben liegt tiefer) ergibt > 90°
}

/** Strecke a→b zur Waagerechten in Grad: positiv = a liegt höher als b, 0 = waagerecht */
export function slopeToHorizontal(a: Pt, b: Pt): number | null {
  const dx = Math.abs(a.x - b.x),
    dy = b.y - a.y;
  if (Math.hypot(dx, dy) < MIN_SEGMENT) return null;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/**
 * Abstand eines Punkts p von der Linie a–b, geteilt durch die Länge a–b (also relativ zur Körpergröße).
 * Vorzeichen: positiv = p liegt im Bild unterhalb der Linie (z. B. Hüfte hängt durch), negativ = oberhalb.
 */
export function relativeOffset(a: Pt, b: Pt, p: Pt): number | null {
  const lx = b.x - a.x,
    ly = b.y - a.y;
  const len = Math.hypot(lx, ly);
  if (!finite(len) || len < MIN_SEGMENT) return null;
  // Kreuzprodukt: Abstand mit Vorzeichen. Normale zeigt im Bild nach unten, wenn die Linie von links nach rechts läuft.
  const cross = (lx * (p.y - a.y) - ly * (p.x - a.x)) / len;
  const down = lx >= 0 ? cross : -cross;
  return down / len;
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
