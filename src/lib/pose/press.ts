/**
 * Schulterdrücken (schräg von vorn): zählen und messen, ohne Bewertung.
 * Genau von der Seite verdecken Kopf und Hantel die Hand, die Winkel springen dann stark.
 * Gezählt wird mit dem Entwurf aus spec.ts. Dessen Grenzwerte für Hinweise werden nicht benutzt.
 */
import {
  initialSpec,
  pickSide,
  stepSpec,
  VISION2_DRAFTS,
  visibleEnough,
  type SpecRep,
  type SpecState,
} from "./spec";
import { angle, leanFromVertical, type Landmark } from "./squat";

const DRAFT = VISION2_DRAFTS.find((s) => s.id === "overheadPress")!;
/** Technischer Pilotwert: An der Schulter verdeckt die Hantel oft das Handgelenk, der Winkel schwankt dort stark */
const SPEC = { ...DRAFT, counter: { ...DRAFT.counter, finishMargin: 30 } };
/** Handgelenk höchstens so weit unter der Schulter (Anteil der Rumpflänge): Hantel ist oben an der Schulter */
const RACK = 0.3;

export type PressFrame = {
  side: "left" | "right";
  elbow: number;
  lean: number;
  /** Unterarm zur Senkrechten, 0 = senkrecht */
  forearm: number;
  /** Höhe des Handgelenks über der Schulter, Einheit wie die Punkte */
  wristHeight: number;
  /** false: Arme hängen, zum Beispiel vor dem Satz oder beim Ablegen */
  racked: boolean;
  visible: boolean;
};

export function measurePress(lms: Landmark[]): PressFrame {
  const side = pickSide(lms, SPEC.required);
  const [sh, el, wr, hip] = (side === "left" ? [11, 13, 15, 23] : [12, 14, 16, 24]).map((i) => lms[i]);
  if (!visibleEnough(lms, SPEC.required, side))
    return { side, elbow: 180, lean: 0, forearm: 0, wristHeight: 0, racked: false, visible: false };
  const trunk = Math.hypot(sh.x - hip.x, sh.y - hip.y);
  const wristHeight = sh.y - wr.y;
  return {
    side,
    elbow: angle(sh, el, wr),
    lean: leanFromVertical(hip, sh),
    forearm: leanFromVertical(el, wr),
    wristHeight,
    racked: wristHeight > -RACK * trunk,
    visible: true,
  };
}

export type PressState = { spec: SpecState; reps: number; lastRep?: SpecRep };
export const initialPress = (): PressState => ({ spec: initialSpec(), reps: 0 });

export function stepPress(st: PressState, lms: Landmark[], f: PressFrame, t: number): PressState {
  if (!f.visible) return st;
  // Hängende Arme sind auch gestreckt. Ohne diese Sperre würde das Hochnehmen der Hantel als Wiederholung zählen.
  if (!f.racked) return { ...st, spec: { ...initialSpec(), reps: st.reps, history: st.spec.history } };
  const spec = stepSpec(SPEC, st.spec, lms, t, false);
  return { spec, reps: spec.reps, lastRep: spec.history[spec.history.length - 1] };
}
