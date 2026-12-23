/**
 * Liegestütz aus Körperpunkten (Seitenansicht). Reine Rechenregeln, testbar ohne Kamera.
 * Hinweise sind Trainingstipps, keine medizinische Bewertung. Grenzwerte: rules.ts (vorläufig).
 */
import { VISION_RULES, type PushupRules } from "./rules";
import { angle, type Landmark } from "./squat";

export type PushupCue =
  | "good"
  | "notVisible"
  | "goDeeper"
  | "hipsSag"
  | "hipsHigh"
  | "slowDown";

export type PushupFrame = {
  elbow: number;
  bodyLine: number;
  hip: "line" | "low" | "high";
  visible: boolean;
};

const SAG_FRAMES = 3;

const L = { sh: 11, el: 13, wr: 15, hip: 23, ank: 27 };
const R = { sh: 12, el: 14, wr: 16, hip: 24, ank: 28 };

export function measurePushup(lms: Landmark[], minVis = 0.5): PushupFrame {
  const vis = (i: number) => lms[i]?.visibility ?? 1;
  const score = (s: typeof L) =>
    Object.values(s).reduce((a, i) => a + vis(i), 0);
  const s = score(L) >= score(R) ? L : R;
  const visible = Object.values(s).every((i) => lms[i] && vis(i) >= minVis);
  if (!visible)
    return { elbow: 180, bodyLine: 180, hip: "line", visible: false };
  const sh = lms[s.sh],
    hip = lms[s.hip],
    ank = lms[s.ank];
  const bodyLine = angle(sh, hip, ank);
  // Liegt die Hüfte unter (größeres y) oder über der Linie Schulter–Knöchel?
  const t = (hip.x - sh.x) / (ank.x - sh.x || 1e-6);
  const lineY = sh.y + t * (ank.y - sh.y);
  const hipPos =
    Math.abs(hip.y - lineY) < 0.005 ? "line" : hip.y > lineY ? "low" : "high";
  return {
    elbow: angle(sh, lms[s.el], lms[s.wr]),
    bodyLine,
    hip: hipPos,
    visible,
  };
}

export type PushupRep = {
  minElbow: number;
  minBodyLine: number;
  hip: "line" | "low" | "high";
  downMs: number;
  cues: PushupCue[];
  rated: boolean;
};

export type PushupState = {
  phase: "up" | "down";
  reps: number;
  goodReps: number;
  minElbow: number;
  minBodyLine: number;
  worstHip: "line" | "low" | "high";
  downStartedAt: number | null;
  bottomAt: number | null;
  smooth: number;
  /** Bilder in Folge mit gebeugter Körperlinie. Einzelne Fehlmessungen lösen keinen Hinweis aus. */
  sagFrames: number;
  cue: PushupCue;
  lastRep?: PushupRep;
  history: PushupRep[];
};

export const initialPushup = (): PushupState => ({
  phase: "up",
  reps: 0,
  goodReps: 0,
  minElbow: 180,
  minBodyLine: 180,
  worstHip: "line",
  downStartedAt: null,
  bottomAt: null,
  smooth: 180,
  sagFrames: 0,
  cue: "good",
  history: [],
});

export function stepPushup(
  st: PushupState,
  f: PushupFrame,
  t: number,
  r: PushupRules = VISION_RULES.pushup,
  evaluate = true,
): PushupState {
  if (!f.visible) return { ...st, cue: "notVisible" };
  const el = st.smooth * 0.5 + f.elbow * 0.5;
  const next: PushupState = {
    ...st,
    smooth: el,
    cue: st.cue === "notVisible" ? "good" : st.cue,
  };
  next.sagFrames = f.bodyLine < r.minBodyLine ? st.sagFrames + 1 : 0;
  const sag = next.sagFrames >= SAG_FRAMES;
  // Hinweis zur Hüfte nur, solange er stimmt
  if (!sag && (next.cue === "hipsSag" || next.cue === "hipsHigh")) next.cue = "good";
  if (st.phase === "up") {
    if (el < r.upAngle && st.downStartedAt === null) next.downStartedAt = t;
    if (el >= r.upAngle + 5) next.downStartedAt = null;
    if (el < r.repAngle)
      Object.assign(next, {
        phase: "down",
        minElbow: el,
        minBodyLine: sag ? f.bodyLine : Math.max(f.bodyLine, r.minBodyLine),
        worstHip: sag ? f.hip : "line",
        bottomAt: t,
      });
    if (evaluate && sag) next.cue = f.hip === "low" ? "hipsSag" : "hipsHigh";
    return next;
  }
  if (el < next.minElbow) Object.assign(next, { minElbow: el, bottomAt: t });
  if (f.bodyLine < next.minBodyLine && (sag || f.bodyLine >= r.minBodyLine))
    Object.assign(next, {
      minBodyLine: f.bodyLine,
      worstHip: sag ? f.hip : next.worstHip,
    });
  if (evaluate && sag) next.cue = f.hip === "low" ? "hipsSag" : "hipsHigh";
  if (el >= r.upAngle) {
    const downMs =
      (next.bottomAt ?? t) - (st.downStartedAt ?? next.bottomAt ?? t);
    const cues: PushupCue[] = [];
    if (evaluate) {
      if (next.minElbow > r.depthAngle) cues.push("goDeeper");
      if (next.minBodyLine < r.minBodyLine)
        cues.push(next.worstHip === "high" ? "hipsHigh" : "hipsSag");
      if (downMs < r.minDownMs) cues.push("slowDown");
    }
    const rep: PushupRep = {
      minElbow: Math.round(next.minElbow),
      minBodyLine: Math.round(next.minBodyLine),
      hip: next.worstHip,
      downMs,
      cues,
      rated: evaluate,
    };
    return {
      ...initialPushup(),
      smooth: el,
      reps: st.reps + 1,
      goodReps: st.goodReps + (evaluate && cues.length === 0 ? 1 : 0),
      cue: evaluate ? (cues[0] ?? "good") : "good",
      lastRep: rep,
      history: [...st.history, rep],
    };
  }
  return next;
}
