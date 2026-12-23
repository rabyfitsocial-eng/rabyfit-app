/**
 * RABYFIT Vision: Regeldatei je Übung.
 * ALLE Werte sind VORLÄUFIGE technische Startwerte für den Pilottest. Sie sind keine fachlich
 * freigegebenen Grenzwerte. Ramy erarbeitet die Regeln (mit ChatGPT) und gibt sie frei.
 * Änderungen hier brauchen keinen Umbau der App.
 */
export type RuleStatus = "vorläufig" | "freigegeben";
export type CameraView = "side" | "front";

export type SquatRules = {
  status: RuleStatus;
  view: CameraView;
  /** Kniewinkel unter Standposition (persönlich gemessen), ab dem eine Wiederholung beginnt */
  startDrop: number;
  /** Kniewinkel, unter dem eine Wiederholung zählt (Zählschwelle, keine Bewertung) */
  repAngle: number;
  /**
   * Tiefe: Oberschenkel (Hüfte→Knie) höchstens so viele Grad über der Waagerechten.
   * Bezieht sich auf die eigene Körperlinie, nicht auf einen pauschalen Kniewinkel.
   */
  thighAboveHorizontal: number;
  /** Oberkörper-Neigung zur Senkrechten: Hinweis, wenn sie während des Satzes deutlich zunimmt */
  leanIncrease: number;
  /** Absolute Obergrenze der Neigung für einen Hinweis */
  maxLean: number;
  minDownMs: number;
};

export type PushupRules = {
  status: RuleStatus;
  view: CameraView;
  /** Ellbogenwinkel oben (gestreckt) */
  upAngle: number;
  /** Ellbogenwinkel, unter dem eine Wiederholung zählt */
  repAngle: number;
  /** Tiefe: Ellbogenwinkel am tiefsten Punkt höchstens */
  depthAngle: number;
  /** Körperlinie Schulter–Hüfte–Knöchel: mindestens so gerade (180 = ganz gerade) */
  minBodyLine: number;
  minDownMs: number;
};

export const VISION_RULES = {
  squat: {
    status: "vorläufig",
    view: "side",
    startDrop: 15,
    repAngle: 120,
    thighAboveHorizontal: 15,
    leanIncrease: 15,
    maxLean: 55,
    minDownMs: 600,
  } satisfies SquatRules,
  pushup: {
    status: "vorläufig",
    view: "side",
    upAngle: 150,
    repAngle: 115,
    depthAngle: 95,
    minBodyLine: 160,
    minDownMs: 500,
  } satisfies PushupRules,
  /**
   * Schulterdrücken: NUR Messwerte, keine Bewertung und keine Hinweise, bis Ramy die Regeln freigibt.
   * Gezählt wird mit dem Entwurf „overheadPress“ aus spec.ts.
   */
  press: { status: "vorläufig", view: "diagonal", rated: false },
} as const;

export type VisionKind = keyof typeof VISION_RULES;

/** Welche Übungen die Kamera schon analysieren kann. Alles andere: Kamera wird nicht angeboten. */
export const VISION_EXERCISES: Record<string, VisionKind> = {
  bw_squat: "squat",
  goblet_squat: "squat",
  back_squat: "squat",
  pushup: "pushup",
  ohp: "press",
  db_ohp: "press",
};

export const visionKindFor = (exerciseId?: string): VisionKind | undefined =>
  exerciseId ? VISION_EXERCISES[exerciseId] : undefined;

/** Mindest-Sichtbarkeit für die Qualitäts-Ampel */
/** minBodyHeight: Summe der Segmentlängen (Schulter bis Knöchel) als Anteil der Bildhöhe */
export const QUALITY = {
  good: 0.7,
  limited: 0.5,
  minBodyHeight: 0.25,
} as const;
