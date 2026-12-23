/**
 * RABYFIT Vision: Übungen als Daten statt als eigener Code.
 *
 * Vorbereitung für Vision 2 und viele weitere Übungen (später auch aus der Datenbank).
 * Eine Übung wird beschrieben durch: welche Punkte nötig sind, welcher Winkel die Wiederholung zählt
 * und welche Prüfungen am Ende einer Wiederholung laufen. Der Zähler unten ist für alle gleich.
 *
 * Die Entwürfe in VISION2_DRAFTS sind NICHT aktiv: Sie werden in der App nicht angeboten, bis Vision 1
 * geprüft ist und Ramy die Regeln fachlich freigibt. Alle Zahlen sind vorläufige Startwerte.
 */
import {
  angle,
  leanFromVertical,
  thighAboveHorizontal,
  type Landmark,
} from "./squat";

export type Point = "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle";

/** MediaPipe-Indizes je Körperseite */
const IDS: Record<"left" | "right", Record<Point, number>> = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
};

/** Messgrößen, die eine Regel benutzen kann */
export type Measure =
  | { kind: "angle"; a: Point; b: Point; c: Point }
  /** Oberkörper (Hüfte→Schulter) zur Senkrechten, 0 = aufrecht */
  | { kind: "trunkLean" }
  /** Oberschenkel (Hüfte→Knie) zur Waagerechten, 0 = waagerecht */
  | { kind: "thighToHorizontal" };

export type SpecCheck = {
  key: string;
  measure: Measure;
  /** Welcher Extremwert der Wiederholung geprüft wird */
  use: "min" | "max";
  /** Erlaubt ist: Wert <= limit (op "atMost") bzw. Wert >= limit (op "atLeast") */
  op: "atMost" | "atLeast";
  limit: number;
  /** i18n-Schlüssel des Hinweises */
  cue: string;
};

export type VisionSpec = {
  id: string;
  status: "entwurf" | "vorläufig" | "freigegeben";
  view: "side" | "front";
  /** Übungen aus dem Katalog, für die diese Regel gilt */
  exercises: string[];
  required: Point[];
  counter: {
    measure: Measure;
    /** "decrease": Winkel wird in der Arbeitsphase kleiner (Kniebeuge), "increase": größer (Drücken nach oben) */
    direction: "decrease" | "increase";
    /** Abstand zur persönlichen Ausgangsposition, ab dem die Bewegung beginnt (Grad) */
    startDrop: number;
    /** Zählschwelle (Grad, absolut) */
    repAt: number;
    /** Wiederholung fertig, wenn höchstens so weit von der Ausgangsposition entfernt (Grad) */
    finishMargin: number;
  };
  checks: SpecCheck[];
  minMoveMs: number;
};

/** Misst eine Größe auf der besser sichtbaren Seite */
export function measureValue(
  m: Measure,
  lms: Landmark[],
  side: "left" | "right",
): number | null {
  const p = (n: Point) => lms[IDS[side][n]];
  if (m.kind === "angle") {
    const a = p(m.a),
      b = p(m.b),
      c = p(m.c);
    return a && b && c ? angle(a, b, c) : null;
  }
  const hip = p("hip");
  if (!hip) return null;
  if (m.kind === "trunkLean") {
    const sh = p("shoulder");
    return sh ? leanFromVertical(hip, sh) : null;
  }
  const knee = p("knee");
  return knee ? thighAboveHorizontal(hip, knee) : null;
}

export function pickSide(lms: Landmark[], required: Point[]): "left" | "right" {
  const score = (s: "left" | "right") =>
    required.reduce((a, n) => a + (lms[IDS[s][n]]?.visibility ?? 0), 0);
  return score("left") >= score("right") ? "left" : "right";
}

export function visibleEnough(
  lms: Landmark[],
  required: Point[],
  side: "left" | "right",
  min = 0.5,
) {
  return required.every((n) => (lms[IDS[side][n]]?.visibility ?? 0) >= min);
}

export type SpecRep = {
  extremes: Record<string, { min: number; max: number }>;
  moveMs: number;
  cues: string[];
  rated: boolean;
};

export type SpecState = {
  phase: "top" | "work";
  reps: number;
  /** persönliche Ausgangsposition (größter Wert in Richtung „oben“) */
  top: number | null;
  smooth: number | null;
  startedAt: number | null;
  turnAt: number | null;
  extremes: Record<string, { min: number; max: number }>;
  history: SpecRep[];
};

export const initialSpec = (): SpecState => ({
  phase: "top",
  reps: 0,
  top: null,
  smooth: null,
  startedAt: null,
  turnAt: null,
  extremes: {},
  history: [],
});

/**
 * Ein Schritt pro Kamerabild, gleich für alle Übungen.
 * Intern wird mit v = Winkel (decrease) bzw. v = −Winkel (increase) gerechnet, damit „Arbeitsphase“ immer „kleiner“ heißt.
 */
export function stepSpec(
  spec: VisionSpec,
  st: SpecState,
  lms: Landmark[],
  t: number,
  evaluate = true,
): SpecState {
  const side = pickSide(lms, spec.required);
  if (!visibleEnough(lms, spec.required, side)) return st;
  const raw = measureValue(spec.counter.measure, lms, side);
  if (raw === null) return st;
  const sign = spec.counter.direction === "decrease" ? 1 : -1;
  const v = sign * raw;
  const smooth = st.smooth === null ? v : st.smooth * 0.5 + v * 0.5;
  const repAt = sign * spec.counter.repAt;
  const next: SpecState = { ...st, smooth };

  const track = () => {
    const ex = { ...next.extremes };
    for (const c of spec.checks) {
      const val = measureValue(c.measure, lms, side);
      if (val === null) continue;
      const cur = ex[c.key];
      ex[c.key] = cur
        ? { min: Math.min(cur.min, val), max: Math.max(cur.max, val) }
        : { min: val, max: val };
    }
    next.extremes = ex;
  };

  if (st.phase === "top") {
    next.top = Math.max(st.top ?? smooth, smooth);
    if (smooth < next.top - spec.counter.startDrop && st.startedAt === null)
      next.startedAt = t;
    if (smooth >= next.top - 5) next.startedAt = null;
    if (smooth < repAt) {
      next.phase = "work";
      next.turnAt = t;
      next.extremes = {};
      track();
    }
    return next;
  }

  if (smooth < (st.smooth ?? smooth)) next.turnAt = t;
  track();
  if (smooth >= (st.top ?? smooth) - spec.counter.finishMargin) {
    const moveMs = (next.turnAt ?? t) - (st.startedAt ?? next.turnAt ?? t);
    const cues: string[] = [];
    if (evaluate) {
      for (const c of spec.checks) {
        const e = next.extremes[c.key];
        if (!e) continue;
        const val = c.use === "min" ? e.min : e.max;
        const ok = c.op === "atMost" ? val <= c.limit : val >= c.limit;
        if (!ok) cues.push(c.cue);
      }
      if (moveMs < spec.minMoveMs) cues.push("slowDown");
    }
    const rep: SpecRep = {
      extremes: next.extremes,
      moveMs,
      cues,
      rated: evaluate,
    };
    return {
      ...initialSpec(),
      top: st.top,
      smooth,
      reps: st.reps + 1,
      history: [...st.history, rep],
    };
  }
  return next;
}

const knee: Measure = { kind: "angle", a: "hip", b: "knee", c: "ankle" };
const hipAngle: Measure = { kind: "angle", a: "shoulder", b: "hip", c: "knee" };
const elbow: Measure = { kind: "angle", a: "shoulder", b: "elbow", c: "wrist" };

/**
 * ENTWÜRFE für Vision 2. Nicht aktiv. Zahlen sind Platzhalter für Ramys fachliche Prüfung.
 * Grenzen der Seitenansicht: Knie nach innen, Rundrücken und seitliches Ausweichen sind nicht zuverlässig messbar.
 */
export const VISION2_DRAFTS: VisionSpec[] = [
  {
    id: "lunge",
    status: "entwurf",
    view: "side",
    exercises: ["split_squat", "walking_lunge"],
    required: ["shoulder", "hip", "knee", "ankle"],
    // Gemessen wird das Bein, das der Kamera näher ist. Für beide Seiten: Seite wechseln.
    counter: {
      measure: knee,
      direction: "decrease",
      startDrop: 15,
      repAt: 120,
      finishMargin: 10,
    },
    checks: [
      {
        key: "depth",
        measure: { kind: "thighToHorizontal" },
        use: "min",
        op: "atMost",
        limit: 15,
        cue: "goDeeper",
      },
      {
        key: "trunk",
        measure: { kind: "trunkLean" },
        use: "max",
        op: "atMost",
        limit: 30,
        cue: "chestUp",
      },
    ],
    minMoveMs: 600,
  },
  {
    id: "hinge",
    status: "entwurf",
    view: "side",
    exercises: ["deadlift", "rdl_db"],
    required: ["shoulder", "hip", "knee", "ankle"],
    // Zählt über den Hüftwinkel (Schulter–Hüfte–Knie): Vorbeugen = kleiner, Aufrichten = größer
    counter: {
      measure: hipAngle,
      direction: "decrease",
      startDrop: 15,
      repAt: 130,
      finishMargin: 10,
    },
    checks: [
      // Oben vollständig aufrichten (Hüfte gestreckt)
      {
        key: "lockout",
        measure: hipAngle,
        use: "max",
        op: "atLeast",
        limit: 165,
        cue: "standTall",
      },
      // Rumänisches Kreuzheben: Knie bleiben leicht gebeugt, aber kein Kniebeugen
      {
        key: "kneeBend",
        measure: knee,
        use: "min",
        op: "atLeast",
        limit: 130,
        cue: "hipsBack",
      },
    ],
    minMoveMs: 700,
  },
  {
    // Zählen und Messen ist aktiv (press.ts). Die Prüfungen unten sind es NICHT, solange Ramy sie nicht freigibt.
    id: "overheadPress",
    status: "entwurf",
    view: "side",
    exercises: ["ohp", "db_ohp"],
    required: ["shoulder", "elbow", "wrist", "hip"],
    // Arbeitsphase = Arm streckt sich nach oben (Ellbogenwinkel wird größer)
    counter: {
      measure: elbow,
      direction: "increase",
      startDrop: 15,
      repAt: 150,
      finishMargin: 15,
    },
    checks: [
      {
        key: "lockout",
        measure: elbow,
        use: "max",
        op: "atLeast",
        limit: 165,
        cue: "pressFull",
      },
      // Kein starkes Hohlkreuz: Oberkörper bleibt nahe der Senkrechten
      {
        key: "trunk",
        measure: { kind: "trunkLean" },
        use: "max",
        op: "atMost",
        limit: 15,
        cue: "ribsDown",
      },
    ],
    minMoveMs: 400,
  },
];

/**
 * Spätere Kandidaten (Maschinen, nur Liste): Beinpresse (Kniewinkel), Latziehen und Rudern am Kabelzug
 * (Ellbogenwinkel, beim Rudern zusätzlich Oberkörperneigung), Hip Thrust (Hüftwinkel).
 * Maschinen verdecken oft Gelenke; dafür braucht es eigene Testvideos.
 */
export const VISION_CANDIDATES = [
  "leg_press",
  "lat_pulldown",
  "cable_row",
  "hip_thrust",
] as const;
