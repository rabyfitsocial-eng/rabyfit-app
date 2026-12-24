/**
 * RABYFIT Vision: Regelprofile je Übungsvariante.
 *
 * Wichtig:
 * - Zählen und Bewerten sind getrennt. Der Zähler nutzt nur eine Messgröße und den persönlichen Bewegungsumfang.
 * - Alle Zahlen hier sind TECHNISCHE PILOTWERTE oder Voreinstellungen für individuelle Ziele.
 *   Keiner ist wissenschaftlich validiert. Die Herkunft jeder Regel steht in ruleBook.ts (Regel-ID).
 * - Profile mit status "entwurf" sind vorbereitet, aber in der App nicht aktiv.
 */
export type PointName =
  | "shoulder"
  | "elbow"
  | "wrist"
  | "hip"
  | "knee"
  | "ankle";

export type MetricKey =
  | "kneeAngle"
  | "hipAngle"
  | "elbowAngle"
  | "trunkLean"
  | "thighSlope"
  | "hipOffset"
  | "bodyIncline"
  /** Hüfthöhe über dem Knöchel (senkrecht, Anteil der Bildhöhe): Ersatz-Zähler */
  | "hipHeight";

export type MetricDef = {
  key: MetricKey;
  /** Punkte, die für diese Messgröße sicher erkannt sein müssen */
  points: PointName[];
};

export type Family = "squat" | "pushup" | "lunge" | "hinge" | "press";

export type Target = {
  key: string;
  ruleId: string;
  metric: MetricKey;
  /** Welcher Wert der Wiederholung zählt: tiefster, höchster oder betragsmäßig größter */
  use: "min" | "max" | "maxAbs";
  op: "atMost" | "atLeast";
  /** Technischer Pilotwert, solange keine eigene Einstellung gewählt ist */
  pilot: number;
  /** Wählbare Ziele (individuell einstellbar). Leer = nicht einstellbar. */
  options: number[];
  /** Zusätzliche Option: Ziel aus der eigenen Kalibrierung übernehmen */
  fromCalibration: boolean;
  /** i18n-Schlüssel des Hinweises, wenn das Ziel nicht erreicht ist */
  cue: string;
};

/** Veränderung gegenüber der eigenen Referenz: wird nur als Bewegungsveränderung angezeigt, nie als Fehler */
export type ChangeCheck = {
  key: string;
  ruleId: string;
  metric: MetricKey;
  use: "min" | "max";
  /** Abweichung in Grad, ab der eine Veränderung angezeigt wird (Pilotwert) */
  threshold: number;
  cue: string;
};

export type Profile = {
  id: string;
  family: Family;
  name: { de: string; en: string };
  status: "pilot" | "entwurf";
  view: "side";
  /** Katalog-Übungen, für die dieses Profil die Voreinstellung ist */
  exercises: string[];
  metrics: MetricKey[];
  counter: {
    ruleId: string;
    metric: MetricKey;
    /** decrease: Messwert wird in der Arbeitsphase kleiner (Beugen), increase: größer (Drücken nach oben) */
    direction: "decrease" | "increase";
    /** Bewegungsbeginn: so weit von der persönlichen Ausgangsposition entfernt (Grad) */
    startDrop: number;
    /** Endposition: Wiederholung fertig, wenn wieder höchstens so weit von der Ausgangsposition entfernt (Grad) */
    finishMargin: number;
    /** Zählschwelle ohne Kalibrierung (absolut, Grad) */
    pilotRepAt: number;
    /** Mit Kalibrierung: gezählt wird ab diesem Anteil des persönlichen Bewegungsumfangs */
    romFraction: number;
  };
  targets: Target[];
  changes: ChangeCheck[];
  /**
   * Ersatz-Zähler bei schräger Kamera: Hüfthöhe. Gezählt wird, wenn sie um dropFraction unter die eigene
   * Ausgangshöhe sinkt; fertig, wenn sie wieder höchstens finishFraction darunter liegt. Nur Zählen, keine Bewertung.
   */
  fallback?: {
    ruleId: string;
    metric: MetricKey;
    dropFraction: number;
    finishFraction: number;
  };
  /** Fußpunkt der Körperlinie: Knöchel, beim Knie-Liegestütz das Knie */
  base?: "ankle" | "knee";
  /** Lage-Prüfung, damit z. B. ein Liegestütz nicht im Stehen „gezählt“ wird */
  position?: { metric: MetricKey; min: number; max: number };
};

export const METRICS: Record<MetricKey, MetricDef> = {
  kneeAngle: { key: "kneeAngle", points: ["hip", "knee", "ankle"] },
  hipAngle: { key: "hipAngle", points: ["shoulder", "hip", "knee"] },
  elbowAngle: { key: "elbowAngle", points: ["shoulder", "elbow", "wrist"] },
  trunkLean: { key: "trunkLean", points: ["hip", "shoulder"] },
  thighSlope: { key: "thighSlope", points: ["hip", "knee"] },
  // Liegestütz: Abstand der Hüfte zur Linie Schulter–Fußpunkt, relativ zur Linienlänge.
  // Der Fußpunkt ist der Knöchel bzw. beim Knie-Liegestütz das Knie (siehe Profil.base).
  hipOffset: { key: "hipOffset", points: ["shoulder", "hip", "ankle"] },
  bodyIncline: { key: "bodyIncline", points: ["shoulder", "ankle"] },
  hipHeight: { key: "hipHeight", points: ["hip", "ankle"] },
};

const SQUAT_COUNTER: Profile["counter"] = {
  ruleId: "SQ-COUNT-01",
  metric: "kneeAngle",
  direction: "decrease",
  startDrop: 15, // vorläufig behalten (Ramy 21.12.)
  finishMargin: 10, // vorläufig behalten (Ramy 21.12.)
  pilotRepAt: 120,
  romFraction: 0.6,
};

const SQUAT_FALLBACK: Profile["fallback"] = {
  ruleId: "SQ-COUNT-02",
  metric: "hipHeight",
  dropFraction: 0.25,
  finishFraction: 0.06,
};

const SQUAT_DEPTH: Target = {
  key: "depth",
  ruleId: "SQ-DEPTH-01",
  metric: "thighSlope",
  use: "min",
  op: "atMost",
  pilot: 15,
  options: [30, 15, 0, -10],
  fromCalibration: true,
  cue: "depthTarget",
};

const SQUAT_TRUNK_CHANGE: ChangeCheck = {
  key: "trunk",
  ruleId: "SQ-TRUNK-01",
  metric: "trunkLean",
  use: "max",
  threshold: 15,
  cue: "trunkChange",
};

const squat = (
  id: string,
  de: string,
  en: string,
  exercises: string[],
): Profile => ({
  id,
  family: "squat",
  name: { de, en },
  status: "pilot",
  view: "side",
  exercises,
  metrics: ["kneeAngle", "thighSlope", "trunkLean", "hipAngle"],
  counter: SQUAT_COUNTER,
  fallback: SQUAT_FALLBACK,
  targets: [SQUAT_DEPTH],
  changes: [SQUAT_TRUNK_CHANGE],
});

const PUSH_COUNTER: Profile["counter"] = {
  ruleId: "PU-COUNT-01",
  metric: "elbowAngle",
  direction: "decrease",
  startDrop: 15,
  finishMargin: 15,
  pilotRepAt: 115,
  romFraction: 0.6,
};

const pushup = (
  id: string,
  de: string,
  en: string,
  exercises: string[],
  position: { min: number; max: number },
  knee = false,
): Profile => ({
  id,
  family: "pushup",
  name: { de, en },
  status: "pilot",
  view: "side",
  exercises,
  metrics: ["elbowAngle", "hipOffset", "bodyIncline"],
  base: knee ? "knee" : "ankle",
  counter: PUSH_COUNTER,
  targets: [
    {
      key: "depth",
      ruleId: "PU-DEPTH-01",
      metric: "elbowAngle",
      use: "min",
      op: "atMost",
      pilot: 95,
      options: [110, 95, 80],
      fromCalibration: true,
      cue: "depthTarget",
    },
    {
      key: "bodyLine",
      ruleId: knee ? "PU-LINE-02" : "PU-LINE-01",
      metric: "hipOffset",
      use: "maxAbs",
      op: "atMost",
      pilot: 0.09,
      options: [],
      fromCalibration: false,
      cue: "bodyLine",
    },
  ],
  changes: [],
  position: { metric: "bodyIncline", ...position },
});

/** Kniebeuge, Liegestütz: Pilot (aktiv). Vision 2: Entwurf (nicht aktiv). */
export const PROFILES: Profile[] = [
  squat("squat_bodyweight", "Kniebeuge ohne Gewicht", "Bodyweight squat", [
    "bw_squat",
  ]),
  squat("squat_goblet", "Goblet Squat", "Goblet squat", ["goblet_squat"]),
  squat("squat_front", "Front Squat", "Front squat", []),
  squat("squat_highbar", "Kniebeuge High-Bar", "High-bar back squat", [
    "back_squat",
  ]),
  squat("squat_lowbar", "Kniebeuge Low-Bar", "Low-bar back squat", []),
  squat("squat_box", "Box Squat", "Box squat", []),
  // Lage: Neigung Schulter–Fuß zur Senkrechten. Normal fast waagerecht, erhöht schräger.
  pushup("pushup_standard", "Liegestütz", "Push-up", ["pushup"], {
    min: 55,
    max: 110,
  }),
  pushup(
    "pushup_incline",
    "Liegestütz erhöht (Hände auf Bank)",
    "Incline push-up",
    [],
    { min: 25, max: 100 },
  ),
  pushup(
    "pushup_knee",
    "Liegestütz auf den Knien",
    "Knee push-up",
    [],
    { min: 45, max: 110 },
    true,
  ),
  // ---------- Vision 2: nur vorbereitet ----------
  {
    id: "lunge",
    family: "lunge",
    name: { de: "Ausfallschritt", en: "Lunge" },
    status: "entwurf",
    view: "side",
    exercises: [],
    metrics: ["kneeAngle", "thighSlope", "trunkLean"],
    counter: { ...SQUAT_COUNTER, ruleId: "LU-COUNT-01" },
    targets: [{ ...SQUAT_DEPTH, ruleId: "LU-DEPTH-01" }],
    changes: [{ ...SQUAT_TRUNK_CHANGE, ruleId: "LU-TRUNK-01" }],
  },
  {
    id: "bulgarian",
    family: "lunge",
    name: { de: "Bulgarische Kniebeuge", en: "Bulgarian split squat" },
    status: "entwurf",
    view: "side",
    exercises: [],
    metrics: ["kneeAngle", "thighSlope", "trunkLean"],
    counter: { ...SQUAT_COUNTER, ruleId: "BS-COUNT-01" },
    targets: [{ ...SQUAT_DEPTH, ruleId: "BS-DEPTH-01" }],
    changes: [{ ...SQUAT_TRUNK_CHANGE, ruleId: "BS-TRUNK-01" }],
  },
  {
    id: "deadlift_conventional",
    family: "hinge",
    name: { de: "Kreuzheben klassisch", en: "Conventional deadlift" },
    status: "entwurf",
    view: "side",
    exercises: [],
    metrics: ["hipAngle", "kneeAngle", "trunkLean"],
    counter: {
      ruleId: "DL-COUNT-01",
      metric: "hipAngle",
      direction: "decrease",
      startDrop: 15,
      finishMargin: 10,
      pilotRepAt: 130,
      romFraction: 0.6,
    },
    targets: [
      {
        key: "lockout",
        ruleId: "DL-LOCK-01",
        metric: "hipAngle",
        use: "max",
        op: "atLeast",
        pilot: 165,
        options: [],
        fromCalibration: true,
        cue: "lockout",
      },
    ],
    changes: [
      {
        key: "knee",
        ruleId: "DL-KNEE-01",
        metric: "kneeAngle",
        use: "min",
        threshold: 15,
        cue: "kneeChange",
      },
    ],
  },
  {
    id: "deadlift_romanian",
    family: "hinge",
    name: { de: "Rumänisches Kreuzheben", en: "Romanian deadlift" },
    status: "entwurf",
    view: "side",
    exercises: [],
    metrics: ["hipAngle", "kneeAngle", "trunkLean"],
    counter: {
      ruleId: "RDL-COUNT-01",
      metric: "hipAngle",
      direction: "decrease",
      startDrop: 15,
      finishMargin: 10,
      pilotRepAt: 130,
      romFraction: 0.6,
    },
    targets: [
      {
        key: "lockout",
        ruleId: "RDL-LOCK-01",
        metric: "hipAngle",
        use: "max",
        op: "atLeast",
        pilot: 165,
        options: [],
        fromCalibration: true,
        cue: "lockout",
      },
    ],
    // Knie bleibt im Vergleich zur eigenen Referenz ähnlich gebeugt (kein Übergang in eine Kniebeuge)
    changes: [
      {
        key: "knee",
        ruleId: "RDL-KNEE-01",
        metric: "kneeAngle",
        use: "min",
        threshold: 15,
        cue: "kneeChange",
      },
    ],
  },
  {
    id: "overhead_press",
    family: "press",
    name: { de: "Schulterdrücken", en: "Overhead press" },
    status: "entwurf",
    view: "side",
    exercises: [],
    metrics: ["elbowAngle", "trunkLean"],
    counter: {
      ruleId: "OHP-COUNT-01",
      metric: "elbowAngle",
      direction: "increase",
      startDrop: 15,
      finishMargin: 15,
      pilotRepAt: 150,
      romFraction: 0.6,
    },
    targets: [
      {
        key: "lockout",
        ruleId: "OHP-LOCK-01",
        metric: "elbowAngle",
        use: "max",
        op: "atLeast",
        pilot: 165,
        options: [],
        fromCalibration: true,
        cue: "lockout",
      },
    ],
    changes: [
      {
        key: "trunk",
        ruleId: "OHP-TRUNK-01",
        metric: "trunkLean",
        use: "max",
        threshold: 10,
        cue: "trunkChange",
      },
    ],
  },
];

export const profileById = (id: string) => PROFILES.find((p) => p.id === id);

export const activeProfiles = (family?: Family) =>
  PROFILES.filter(
    (p) => p.status === "pilot" && (!family || p.family === family),
  );

/** Voreingestelltes Profil für eine Katalog-Übung (nur aktive) */
export const profileForExercise = (exerciseId?: string) =>
  exerciseId
    ? PROFILES.find(
        (p) => p.status === "pilot" && p.exercises.includes(exerciseId),
      )
    : undefined;
