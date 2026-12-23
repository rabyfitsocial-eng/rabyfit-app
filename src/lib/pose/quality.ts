/**
 * Qualitäts-Ampel der Bewegungserkennung.
 * good = alle nötigen Punkte sicher sichtbar → zählen und bewerten.
 * limited = Punkte unsicher → nur zählen, keine Bewertung.
 * none = keine Auswertung, mit Grund. Die App täuscht keine Bewertung vor.
 */
import { QUALITY, type VisionKind } from "./rules";
import type { Landmark } from "./squat";

export type Quality = "good" | "limited" | "none";
export type QualityReason =
  | "ok"
  | "noPerson"
  | "jointsHidden"
  | "outOfFrame"
  | "tooFar"
  | "wrongPosition";

const SIDE_IDS = {
  squat: { left: [11, 23, 25, 27], right: [12, 24, 26, 28] },
  pushup: { left: [11, 13, 15, 23, 27], right: [12, 14, 16, 24, 28] },
  press: { left: [11, 13, 15, 23], right: [12, 14, 16, 24] },
} as const;

export function requiredIds(kind: VisionKind, lms: Landmark[]): number[] {
  const ids = SIDE_IDS[kind];
  const v = (l: readonly number[]) =>
    l.reduce((a, i) => a + (lms[i]?.visibility ?? 0), 0);
  return [...(v(ids.left) >= v(ids.right) ? ids.left : ids.right)];
}

export function assessQuality(
  kind: VisionKind,
  lms: Landmark[] | null,
): { quality: Quality; reason: QualityReason } {
  if (!lms || lms.length < 33) return { quality: "none", reason: "noPerson" };
  const ids = requiredIds(kind, lms);
  const pts = ids.map((i) => lms[i]);
  const vis = pts.map((p) => p.visibility ?? 1);
  if (pts.some((p) => p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02))
    return { quality: "none", reason: "outOfFrame" };
  if (Math.min(...vis) < QUALITY.limited)
    return { quality: "none", reason: "jointsHidden" };
  // Körpergröße im Bild als Summe der Segmentlängen: bleibt in der Hocke gleich (anders als die Bildhöhe)
  // Beim Schulterdrücken reicht der Oberkörper (Schulter–Hüfte), er ist etwa ein Drittel dieser Strecke
  const chain =
    kind === "squat" ? pts : kind === "press" ? [pts[0], pts[3]] : [pts[0], pts[3], pts[4]];
  let size = 0;
  for (let i = 1; i < chain.length; i++)
    size += Math.hypot(
      chain[i].x - chain[i - 1].x,
      chain[i].y - chain[i - 1].y,
    );
  if (kind === "press") size *= 3;
  if (size < QUALITY.minBodyHeight)
    return { quality: "none", reason: "tooFar" };
  if (kind === "pushup") {
    // Liegestütz: Körper muss eher waagerecht liegen (Schulter–Knöchel)
    const sh = lms[ids[0]],
      ank = lms[ids[ids.length - 1]];
    if (Math.abs(sh.y - ank.y) > Math.abs(sh.x - ank.x))
      return { quality: "none", reason: "wrongPosition" };
  }
  if (Math.min(...vis) < QUALITY.good)
    return { quality: "limited", reason: "jointsHidden" };
  return { quality: "good", reason: "ok" };
}
