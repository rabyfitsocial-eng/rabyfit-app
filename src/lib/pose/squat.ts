/**
 * Technik-Check Kniebeuge aus Körperpunkten (MediaPipe Pose, 33 Punkte, Werte 0..1 im Bild).
 * Reine Rechenregeln ohne Kamera, damit sie getestet werden können.
 * Hinweise sind Trainingshinweise, keine medizinische Bewertung.
 */
import { VISION_RULES, type SquatRules } from "./rules";

export type Landmark = {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
};

/** MediaPipe-Indizes */
export const LM = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
  leftHeel: 29,
  rightHeel: 30,
  leftFoot: 31,
  rightFoot: 32,
} as const;

export type Cue = "notVisible" | "goDeeper" | "chestUp" | "slowDown" | "good";

/** Kompatibel zu früher: technische Startwerte aus der Regeldatei (VORLÄUFIG). */
export type SquatSettings = SquatRules & { minVisibility: number };
export const DEFAULT_SQUAT: SquatSettings = {
  ...VISION_RULES.squat,
  minVisibility: 0.5,
};

/** Winkel bei b zwischen a-b-c in Grad (Bildkoordinaten) */
export function angle(a: Landmark, b: Landmark, c: Landmark) {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (!m) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI;
}

/** Neigung der Linie Hüfte→Schulter zur Senkrechten in Grad (0 = aufrecht) */
export function leanFromVertical(hip: Landmark, shoulder: Landmark) {
  const dx = shoulder.x - hip.x;
  const dy = hip.y - shoulder.y; // Bild-y wächst nach unten
  return (Math.atan2(Math.abs(dx), Math.max(1e-6, dy)) * 180) / Math.PI;
}

/** Oberschenkel zur Waagerechten in Grad: positiv = Hüfte über dem Knie, 0 = waagerecht, negativ = tiefer */
export function thighAboveHorizontal(hip: Landmark, knee: Landmark) {
  const dx = Math.abs(hip.x - knee.x);
  const dy = knee.y - hip.y;
  return (Math.atan2(dy, Math.max(1e-6, dx)) * 180) / Math.PI;
}

export type Frame = {
  side: "left" | "right";
  knee: number;
  lean: number;
  thigh: number;
  visible: boolean;
};

/** Wählt die Körperseite, die die Kamera besser sieht (Handy seitlich aufstellen). */
export function measure(
  lms: Landmark[],
  s: SquatSettings = DEFAULT_SQUAT,
): Frame {
  const vis = (i: number) => lms[i]?.visibility ?? 1;
  const score = (ids: number[]) => ids.reduce((a, i) => a + vis(i), 0);
  const left = [LM.leftShoulder, LM.leftHip, LM.leftKnee, LM.leftAnkle];
  const right = [LM.rightShoulder, LM.rightHip, LM.rightKnee, LM.rightAnkle];
  const side = score(left) >= score(right) ? "left" : "right";
  const [sh, hip, knee, ank] = (side === "left" ? left : right).map(
    (i) => lms[i],
  );
  const visible =
    !!(sh && hip && knee && ank) &&
    (side === "left" ? left : right).every((i) => vis(i) >= s.minVisibility);
  if (!visible) return { side, knee: 180, lean: 0, thigh: 90, visible: false };
  return {
    side,
    knee: angle(hip, knee, ank),
    lean: leanFromVertical(hip, sh),
    thigh: thighAboveHorizontal(hip, knee),
    visible,
  };
}

export type SquatRep = {
  minKnee: number;
  minThigh: number;
  maxLean: number;
  downMs: number;
  cues: Cue[];
  /** false = Erkennung unsicher, nur gezählt */ rated: boolean;
};

export type SquatState = {
  phase: "up" | "down";
  reps: number;
  /** Wiederholungen ohne Hinweis (nur bei guter Erkennung) */
  goodReps: number;
  /** tiefster Kniewinkel der laufenden Wiederholung */
  minKnee: number;
  minThigh: number;
  maxLean: number;
  downStartedAt: number | null;
  bottomAt: number | null;
  /** Hinweis, der gerade angezeigt wird */
  cue: Cue;
  lastRep?: SquatRep;
  history: SquatRep[];
  /** Geglätteter Kniewinkel (gegen Zittern) */
  smoothKnee: number;
  /** Persönliche Standposition: größter Kniewinkel im Stehen (statt pauschalem Wert) */
  standKnee: number;
  /** Oberkörperneigung der ersten Wiederholung als persönlicher Bezug */
  baseLean: number | null;
};

export const initialSquat = (): SquatState => ({
  phase: "up",
  reps: 0,
  goodReps: 0,
  minKnee: 180,
  minThigh: 90,
  maxLean: 0,
  downStartedAt: null,
  bottomAt: null,
  cue: "good",
  history: [],
  smoothKnee: 180,
  standKnee: 0,
  baseLean: null,
});

/**
 * Ein Schritt pro Kamerabild. evaluate = false: nur zählen, keine Bewertung (Erkennung unsicher).
 * Die Standposition wird persönlich gemessen; die Tiefe bezieht sich auf die Oberschenkel-Linie.
 */
export function stepSquat(
  st: SquatState,
  f: Frame,
  t: number,
  s: SquatSettings = DEFAULT_SQUAT,
  evaluate = true,
): SquatState {
  if (!f.visible) return { ...st, cue: "notVisible" };
  const knee = st.smoothKnee * 0.5 + f.knee * 0.5;
  const next: SquatState = {
    ...st,
    smoothKnee: knee,
    cue: st.cue === "notVisible" ? "good" : st.cue,
  };
  const leanLimit = Math.min(
    s.maxLean,
    (st.baseLean ?? s.maxLean) + s.leanIncrease,
  );

  if (st.phase === "up") {
    next.standKnee = Math.max(st.standKnee, knee);
    const stand = next.standKnee;
    if (knee < stand - s.startDrop && st.downStartedAt === null)
      next.downStartedAt = t;
    if (knee >= stand - 5) next.downStartedAt = null;
    if (knee < s.repAngle) {
      next.phase = "down";
      next.minKnee = knee;
      next.minThigh = f.thigh;
      next.maxLean = f.lean;
      next.bottomAt = t;
    }
    if (evaluate && next.downStartedAt !== null && f.lean > leanLimit)
      next.cue = "chestUp";
    return next;
  }

  // phase down
  if (knee < next.minKnee) {
    next.minKnee = knee;
    next.bottomAt = t;
  }
  next.minThigh = Math.min(next.minThigh, f.thigh);
  next.maxLean = Math.max(next.maxLean, f.lean);
  if (evaluate && f.lean > leanLimit) next.cue = "chestUp";

  if (knee >= st.standKnee - 10) {
    const downMs =
      (next.bottomAt ?? t) - (st.downStartedAt ?? next.bottomAt ?? t);
    const cues: Cue[] = [];
    if (evaluate) {
      if (next.minThigh > s.thighAboveHorizontal) cues.push("goDeeper");
      if (next.maxLean > leanLimit) cues.push("chestUp");
      if (downMs < s.minDownMs) cues.push("slowDown");
    }
    const rep: SquatRep = {
      minKnee: Math.round(next.minKnee),
      minThigh: Math.round(next.minThigh),
      maxLean: Math.round(next.maxLean),
      downMs,
      cues,
      rated: evaluate,
    };
    return {
      ...initialSquat(),
      smoothKnee: knee,
      standKnee: st.standKnee,
      baseLean: st.baseLean ?? next.maxLean,
      reps: st.reps + 1,
      goodReps: st.goodReps + (evaluate && cues.length === 0 ? 1 : 0),
      cue: evaluate ? (cues[0] ?? "good") : "good",
      lastRep: rep,
      history: [...st.history, rep],
    };
  }
  return next;
}
