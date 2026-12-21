/**
 * Technik-Check Kniebeuge aus Körperpunkten (MediaPipe Pose, 33 Punkte, Werte 0..1 im Bild).
 * Reine Rechenregeln ohne Kamera, damit sie getestet werden können.
 * Hinweise sind Trainingshinweise, keine medizinische Bewertung.
 */
export type Landmark = { x: number; y: number; z?: number; visibility?: number };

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

export type Cue = 'notVisible' | 'goDeeper' | 'chestUp' | 'slowDown' | 'good';

export type SquatSettings = {
  /** Kniewinkel, ab dem man als „stehend“ gilt */
  standAngle: number;
  /** Kniewinkel, ab dem eine Wiederholung zählt (ca. 90° = Oberschenkel waagerecht) */
  repAngle: number;
  /** Kniewinkel, unter dem die Tiefe als gut gilt */
  depthAngle: number;
  /** Maximale Oberkörper-Neigung zur Senkrechten in Grad */
  maxLean: number;
  /** Mindestdauer für den Weg nach unten in ms */
  minDownMs: number;
  /** Mindest-Sichtbarkeit der Punkte */
  minVisibility: number;
};

/** VORLÄUFIGE Schwellen, von Ramy als Trainer zu prüfen */
export const DEFAULT_SQUAT: SquatSettings = {
  standAngle: 160,
  repAngle: 120,
  depthAngle: 100,
  maxLean: 50,
  minDownMs: 600,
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

export type Frame = {
  side: 'left' | 'right';
  knee: number;
  lean: number;
  visible: boolean;
};

/** Wählt die Körperseite, die die Kamera besser sieht (Handy seitlich aufstellen). */
export function measure(lms: Landmark[], s: SquatSettings = DEFAULT_SQUAT): Frame {
  const vis = (i: number) => lms[i]?.visibility ?? 1;
  const score = (ids: number[]) => ids.reduce((a, i) => a + vis(i), 0);
  const left = [LM.leftShoulder, LM.leftHip, LM.leftKnee, LM.leftAnkle];
  const right = [LM.rightShoulder, LM.rightHip, LM.rightKnee, LM.rightAnkle];
  const side = score(left) >= score(right) ? 'left' : 'right';
  const [sh, hip, knee, ank] = (side === 'left' ? left : right).map((i) => lms[i]);
  const visible = !!(sh && hip && knee && ank) && (side === 'left' ? left : right).every((i) => vis(i) >= s.minVisibility);
  if (!visible) return { side, knee: 180, lean: 0, visible: false };
  return { side, knee: angle(hip, knee, ank), lean: leanFromVertical(hip, sh), visible };
}

export type SquatState = {
  phase: 'up' | 'down';
  reps: number;
  /** Wiederholungen mit guter Tiefe und aufrechtem Oberkörper */
  goodReps: number;
  /** tiefster Kniewinkel der laufenden Wiederholung */
  minKnee: number;
  maxLean: number;
  downStartedAt: number | null;
  bottomAt: number | null;
  /** Hinweis, der gerade angezeigt wird */
  cue: Cue;
  lastRep?: { minKnee: number; maxLean: number; downMs: number; cues: Cue[] };
  /** Geglätteter Kniewinkel (gegen Zittern) */
  smoothKnee: number;
};

export const initialSquat = (): SquatState => ({
  phase: 'up',
  reps: 0,
  goodReps: 0,
  minKnee: 180,
  maxLean: 0,
  downStartedAt: null,
  bottomAt: null,
  cue: 'good',
  smoothKnee: 180,
});

/** Ein Schritt pro Kamerabild. Gibt den neuen Zustand zurück. */
export function stepSquat(st: SquatState, f: Frame, t: number, s: SquatSettings = DEFAULT_SQUAT): SquatState {
  if (!f.visible) return { ...st, cue: 'notVisible' };
  const knee = st.smoothKnee * 0.5 + f.knee * 0.5;
  const next: SquatState = { ...st, smoothKnee: knee, cue: st.cue === 'notVisible' ? 'good' : st.cue };

  if (st.phase === 'up') {
    if (knee < s.standAngle - 10 && st.downStartedAt === null) next.downStartedAt = t;
    if (knee >= s.standAngle) next.downStartedAt = null;
    if (knee < s.repAngle) {
      next.phase = 'down';
      next.minKnee = knee;
      next.maxLean = f.lean;
      next.bottomAt = t;
    }
    // Live-Hinweis beim Runtergehen
    if (next.downStartedAt !== null && f.lean > s.maxLean) next.cue = 'chestUp';
    return next;
  }

  // phase down
  if (knee < next.minKnee) {
    next.minKnee = knee;
    next.bottomAt = t;
  }
  next.maxLean = Math.max(next.maxLean, f.lean);
  if (f.lean > s.maxLean) next.cue = 'chestUp';

  if (knee >= s.standAngle) {
    const downMs = (next.bottomAt ?? t) - (st.downStartedAt ?? next.bottomAt ?? t);
    const cues: Cue[] = [];
    if (next.minKnee > s.depthAngle) cues.push('goDeeper');
    if (next.maxLean > s.maxLean) cues.push('chestUp');
    if (downMs < s.minDownMs) cues.push('slowDown');
    return {
      ...initialSquat(),
      smoothKnee: knee,
      reps: st.reps + 1,
      goodReps: st.goodReps + (cues.length === 0 ? 1 : 0),
      cue: cues[0] ?? 'good',
      lastRep: { minKnee: Math.round(next.minKnee), maxLean: Math.round(next.maxLean), downMs, cues },
    };
  }
  return next;
}
