/**
 * RABYFIT Vision Engine: ein Ablauf für alle Profile.
 *
 * Pro Kamerabild:
 * 1. Körperseite wählen und während des Satzes möglichst beibehalten.
 * 2. Jede Messgröße nur berechnen, wenn ihre Punkte sicher erkannt sind (sonst null).
 * 3. Zeitbasiert glätten (echte Zeitstempel).
 * 4. ZÄHLEN: nur über die Zähl-Messgröße und den persönlichen Bewegungsumfang.
 *    Ist die Zähl-Messgröße unsicher, wird nicht gezählt. Fällt sie während einer Wiederholung zu lange aus,
 *    wird diese Wiederholung verworfen (Erkennungsausfall), statt unsicher zu zählen.
 * 5. Pro Wiederholung werden die Extremwerte aller Messgrößen gesammelt. BEWERTEN passiert getrennt (evaluate.ts).
 */
import {
  inclineFromVertical,
  relativeOffset,
  safeAngle,
  slopeToHorizontal,
  toImage,
  type Pt,
} from "./geometry";
import {
  METRICS,
  type MetricKey,
  type PointName,
  type Profile,
} from "./profiles";

export type Side = "left" | "right";

const IDS: Record<Side, Record<PointName, number>> = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
};

export type EngineConfig = {
  /** Mindest-Sichtbarkeit je Punkt, damit eine Messgröße gilt (Pilotwert, Regel Q-VIS-01) */
  minVisibility: number;
  /** Rand: Punkt muss im Bild liegen (Q-FRAME-01) */
  frameMargin: number;
  /** Zeitkonstante der Glättung in ms (T-SMOOTH-01) */
  smoothTauMs: number;
  /** So lange darf die Zähl-Messgröße in einer Wiederholung fehlen, bevor sie verworfen wird (Q-DROP-01) */
  maxGapMs: number;
  /** Seitenwechsel nur, wenn die andere Seite so viel besser sichtbar ist ... (T-SIDE-01) */
  sideSwitchMargin: number;
  /** ... und das so viele Bilder hintereinander */
  sideSwitchFrames: number;
  /** Kamera nicht seitlich genug: Abstand der Hüftgelenke links/rechts relativ zur Rumpflänge (Q-VIEW-01) */
  maxViewOffset: number;
};

export const DEFAULT_CONFIG: EngineConfig = {
  minVisibility: 0.6,
  frameMargin: 0.02,
  smoothTauMs: 90,
  maxGapMs: 400,
  sideSwitchMargin: 0.6,
  sideSwitchFrames: 15,
  maxViewOffset: 0.12,
};

export type Calibration = {
  profileId: string;
  date: string;
  /** Ausgangsposition der Zähl-Messgröße (Grad) */
  top: number;
  /** tiefster bzw. höchster Punkt der Referenzwiederholungen (Grad, Median) */
  bottom: number;
  /** persönlicher Bewegungsumfang (Grad) */
  rom: number;
  /** Median der Extremwerte je Messgröße aus den Referenzwiederholungen */
  reference: Partial<Record<MetricKey, { min: number; max: number }>>;
  /** Referenzwiederholungen sind nur ein Bezug, keine Aussage über Technik */
  reps: number;
};

export type Extremes = Partial<
  Record<MetricKey, { min: number; max: number; maxAbs: number }>
>;

export type RepRecord = {
  index: number;
  /** Referenzwiederholung (Kalibrierung): wird nicht bewertet */
  reference: boolean;
  extremes: Extremes;
  /** Messgrößen, die während der Wiederholung zeitweise unsicher waren: nicht bewertbar */
  unreliable: MetricKey[];
  /** Zeit von Bewegungsbeginn bis Umkehrpunkt und vom Umkehrpunkt bis Ende (nur Info) */
  downMs: number;
  upMs: number;
  /** Welcher Zähler die Wiederholung erkannt hat (Ersatz = Hüfthöhe bei schräger Kamera) */
  counter: "primary" | "fallback";
  /** Zähl-Messgröße am Umkehrpunkt (Grad) */
  turn: number;
  /** Zähl-Messgröße in der Ausgangsposition vor der Wiederholung (Grad) */
  start: number;
};

export type FrameQuality = "good" | "limited" | "none";

export type EngineState = {
  side: Side | null;
  sideVotes: number;
  lastT: number | null;
  smooth: Partial<Record<MetricKey, number>>;
  phase: "top" | "work";
  /** persönliche Ausgangsposition im Satz (Vorzeichen-Raum, siehe signed) */
  top: number | null;
  startedAt: number | null;
  turnAt: number | null;
  turnVal: number | null;
  gapMs: number;
  extremes: Extremes;
  unreliable: MetricKey[];
  reps: number;
  history: RepRecord[];
  /** verworfene Wiederholungen wegen Erkennungsausfall */
  dropouts: number;
  /** Bilder ohne sichere Zähl-Messgröße */
  lostFrames: number;
  frames: number;
  quality: FrameQuality;
  /** Ersatz-Zähler: Ausgangshöhe und ob die laufende Wiederholung damit gezählt wird */
  fbTop: number | null;
  usingFallback: boolean;
  /** Kamera steht seitlich genug für Winkel-Bewertungen */
  viewOk: boolean;
  /** aktuelle Werte (für Anzeige) */
  values: Partial<Record<MetricKey, number>>;
  /** Kalibrierung: so viele Referenzwiederholungen werden noch aufgenommen (0 = keine Kalibrierung aktiv) */
  referenceLeft: number;
};

export const initialEngine = (referenceReps = 0): EngineState => ({
  side: null,
  sideVotes: 0,
  lastT: null,
  smooth: {},
  phase: "top",
  top: null,
  startedAt: null,
  turnAt: null,
  turnVal: null,
  gapMs: 0,
  extremes: {},
  unreliable: [],
  reps: 0,
  history: [],
  dropouts: 0,
  lostFrames: 0,
  frames: 0,
  quality: "none",
  viewOk: true,
  fbTop: null,
  usingFallback: false,
  values: {},
  referenceLeft: referenceReps,
});

function pointsFor(metric: MetricKey, profile: Profile): PointName[] {
  const pts = METRICS[metric].points;
  if (profile.base === "knee")
    return pts.map((p) => (p === "ankle" ? "knee" : p));
  return pts;
}

function sideScore(lms: Pt[], side: Side, pts: PointName[]) {
  return pts.reduce((a, n) => a + (lms[IDS[side][n]]?.visibility ?? 0), 0);
}

function reliable(lms: Pt[], side: Side, pts: PointName[], cfg: EngineConfig) {
  return pts.every((n) => {
    const p = lms[IDS[side][n]];
    return (
      !!p &&
      (p.visibility ?? 0) >= cfg.minVisibility &&
      p.x >= -cfg.frameMargin &&
      p.x <= 1 + cfg.frameMargin &&
      p.y >= -cfg.frameMargin &&
      p.y <= 1 + cfg.frameMargin
    );
  });
}

/** Berechnet eine Messgröße in echten Bildproportionen. null = unsicher oder ungültig. */
export function computeMetric(
  metric: MetricKey,
  lms: Pt[],
  side: Side,
  aspect: number,
  profile: Profile,
  cfg: EngineConfig = DEFAULT_CONFIG,
): number | null {
  const pts = pointsFor(metric, profile);
  if (!reliable(lms, side, pts, cfg)) return null;
  const P = (n: PointName) => toImage(lms[IDS[side][n]], aspect);
  const base = profile.base === "knee" ? P("knee") : P("ankle");
  switch (metric) {
    case "kneeAngle":
      return safeAngle(P("hip"), P("knee"), P("ankle"));
    case "hipAngle":
      return safeAngle(P("shoulder"), P("hip"), P("knee"));
    case "elbowAngle":
      return safeAngle(P("shoulder"), P("elbow"), P("wrist"));
    case "trunkLean":
      return inclineFromVertical(P("hip"), P("shoulder"));
    case "thighSlope":
      return slopeToHorizontal(P("hip"), P("knee"));
    case "hipOffset":
      return relativeOffset(P("shoulder"), base, P("hip"));
    case "bodyIncline":
      return inclineFromVertical(base, P("shoulder"));
    case "hipHeight": {
      const h = P("ankle").y - P("hip").y;
      return h > 0.02 ? h : null;
    }
  }
}

/** Zähl-Raum: Arbeitsphase heißt immer „Wert wird kleiner“ */
const signed = (p: Profile, v: number) =>
  p.counter.direction === "decrease" ? v : -v;
const unsigned = (p: Profile, v: number) =>
  p.counter.direction === "decrease" ? v : -v;

/** Zählschwelle: mit Kalibrierung aus dem persönlichen Bewegungsumfang, sonst Pilotwert */
export function repThreshold(
  p: Profile,
  cal: Calibration | null | undefined,
): number {
  if (cal && cal.rom > 0) {
    const topS = signed(p, cal.top);
    return topS - p.counter.romFraction * cal.rom;
  }
  return signed(p, p.counter.pilotRepAt);
}

export function step(
  p: Profile,
  st: EngineState,
  lms: Pt[] | null,
  t: number,
  aspect: number,
  cal: Calibration | null | undefined,
  cfg: EngineConfig = DEFAULT_CONFIG,
): EngineState {
  const dt = st.lastT === null ? 0 : Math.max(0, t - st.lastT);
  const next: EngineState = { ...st, lastT: t, frames: st.frames + 1 };
  const counterPts = pointsFor(p.counter.metric, p);

  if (!lms) return lose(p, next, dt, cfg);

  // 1. Körperseite: beim ersten Bild die besser sichtbare, danach nur mit deutlichem Vorsprung und nicht mitten in der Wiederholung
  const l = sideScore(lms, "left", counterPts),
    r = sideScore(lms, "right", counterPts);
  if (!next.side) next.side = l >= r ? "left" : "right";
  else {
    const other: Side = next.side === "left" ? "right" : "left";
    const lead = (other === "left" ? l : r) - (next.side === "left" ? l : r);
    next.sideVotes = lead > cfg.sideSwitchMargin ? st.sideVotes + 1 : 0;
    if (next.sideVotes >= cfg.sideSwitchFrames && st.phase === "top") {
      next.side = other;
      next.sideVotes = 0;
      next.smooth = {};
    }
  }
  const side = next.side;

  // 2. + 3. Messgrößen einzeln prüfen und zeitbasiert glätten
  const alpha = dt <= 0 || dt > 500 ? 1 : 1 - Math.exp(-dt / cfg.smoothTauMs);
  const values: Partial<Record<MetricKey, number>> = {};
  const smooth: Partial<Record<MetricKey, number>> = { ...next.smooth };
  for (const m of new Set<MetricKey>([
    p.counter.metric,
    ...p.metrics,
    ...(p.position ? [p.position.metric] : []),
    ...(p.fallback ? [p.fallback.metric] : []),
  ])) {
    const v = computeMetric(m, lms, side, aspect, p, cfg);
    if (v === null) {
      delete smooth[m];
      continue;
    }
    const prev = smooth[m];
    smooth[m] = prev === undefined || dt > 500 ? v : prev + alpha * (v - prev);
    values[m] = smooth[m];
  }
  next.smooth = smooth;
  next.values = values;

  // Blickwinkel: In reiner Seitenansicht liegen linke und rechte Hüfte fast übereinander.
  next.viewOk = viewOffset(lms, aspect) <= cfg.maxViewOffset;
  if (!next.viewOk)
    for (const m of p.metrics)
      if (m !== p.counter.metric && m !== p.position?.metric) delete values[m];

  // Lage-Prüfung (z. B. Liegestütz: Körper muss eher waagerecht sein)
  const pos = p.position ? values[p.position.metric] : undefined;
  const wrongPosition =
    !!p.position &&
    (pos === undefined || pos < p.position.min || pos > p.position.max);

  // Ersatz-Zähler, wenn die Kamera nicht seitlich steht (Winkel dann unzuverlässig): Hüfthöhe über dem Knöchel.
  // Senkrechte Abstände hängen kaum vom Blickwinkel ab. Gilt nur zum Zählen, nie zum Bewerten.
  const fb = p.fallback;
  const fbVal = fb ? values[fb.metric] : undefined;
  if (fb && fbVal !== undefined && st.phase === "top")
    next.fbTop = Math.max(st.fbTop ?? fbVal, fbVal);
  const useFb =
    st.phase === "work"
      ? st.usingFallback
      : !!fb && !next.viewOk && fbVal !== undefined;
  next.usingFallback = useFb;

  const counterVal = useFb ? fbVal : values[p.counter.metric];
  if (counterVal === undefined || wrongPosition) return lose(p, next, dt, cfg);

  next.gapMs = 0;
  const allMetrics = p.metrics.every((m) => values[m] !== undefined);
  next.quality = allMetrics ? "good" : "limited";

  // 4. Zählen (Arbeitsphase heißt immer: Wert wird kleiner)
  let v: number,
    top: number | null,
    repAt: number,
    startDrop: number,
    finishMargin: number;
  if (useFb && fb) {
    v = counterVal;
    top = next.fbTop;
    const ref = top ?? v;
    repAt = ref * (1 - fb.dropFraction);
    startDrop = ref * 0.05;
    finishMargin = ref * fb.finishFraction;
  } else {
    v = signed(p, counterVal);
    top = st.phase === "top" ? Math.max(st.top ?? v, v) : st.top;
    repAt = repThreshold(p, cal);
    startDrop = p.counter.startDrop;
    finishMargin = p.counter.finishMargin;
  }
  if (st.phase === "top") {
    if (!useFb) next.top = top;
    const ref = top ?? v;
    if (v < ref - startDrop && st.startedAt === null) next.startedAt = t;
    if (v >= ref - Math.min(5, startDrop / 3)) next.startedAt = null;
    if (v < repAt) {
      next.phase = "work";
      next.turnAt = t;
      next.turnVal = v;
      next.extremes = {};
      next.unreliable = [];
      collect(p, next, values);
    }
    return next;
  }

  collect(p, next, values);
  if (v < (st.turnVal ?? v)) {
    next.turnVal = v;
    next.turnAt = t;
  }
  if (v >= (top ?? v) - finishMargin) {
    const startAt = st.startedAt ?? st.turnAt ?? t;
    const primary = next.extremes[p.counter.metric];
    const rep: RepRecord = {
      index: st.reps + 1,
      reference: st.referenceLeft > 0 && !useFb,
      counter: useFb ? "fallback" : "primary",
      extremes: next.extremes,
      unreliable: next.unreliable,
      downMs: Math.round((next.turnAt ?? t) - startAt),
      upMs: Math.round(t - (next.turnAt ?? t)),
      // Bei Ersatz-Zähler: Winkel der Haupt-Messgröße nur zur Info (unzuverlässig, nicht bewertet)
      turn: useFb
        ? Math.round(
            primary
              ? p.counter.direction === "decrease"
                ? primary.min
                : primary.max
              : 0,
          )
        : Math.round(unsigned(p, next.turnVal ?? v)),
      start: useFb ? 0 : Math.round(unsigned(p, st.top ?? v)),
    };
    return {
      ...next,
      phase: "top",
      startedAt: null,
      turnAt: null,
      turnVal: null,
      extremes: {},
      unreliable: [],
      usingFallback: false,
      reps: st.reps + 1,
      history: [...st.history, rep],
      referenceLeft: useFb
        ? st.referenceLeft
        : Math.max(0, st.referenceLeft - 1),
    };
  }
  return next;
}

/** Abstand der Hüftgelenke links/rechts (waagerecht) relativ zur Rumpflänge. 0, wenn die ferne Seite nicht erkannt ist. */
export function viewOffset(lms: Pt[], aspect: number): number {
  const lh = lms[23],
    rh = lms[24],
    ls = lms[11],
    rs = lms[12];
  if (!lh || !rh || !ls || !rs) return 0;
  if ((lh.visibility ?? 0) < 0.3 || (rh.visibility ?? 0) < 0.3) return 0;
  const torso = Math.hypot((ls.x - lh.x) * aspect, ls.y - lh.y);
  if (torso < 0.01) return 0;
  return (Math.abs(lh.x - rh.x) * aspect) / torso;
}

/** Extremwerte sammeln; fehlende Messgrößen als unsicher markieren */
function collect(
  p: Profile,
  st: EngineState,
  values: Partial<Record<MetricKey, number>>,
) {
  const ex: Extremes = { ...st.extremes };
  const bad = new Set(st.unreliable);
  for (const m of p.metrics) {
    const v = values[m];
    if (v === undefined) {
      bad.add(m);
      continue;
    }
    const cur = ex[m];
    ex[m] = cur
      ? {
          min: Math.min(cur.min, v),
          max: Math.max(cur.max, v),
          maxAbs: Math.max(cur.maxAbs, Math.abs(v)),
        }
      : { min: v, max: v, maxAbs: Math.abs(v) };
  }
  st.extremes = ex;
  st.unreliable = [...bad];
}

/** Zähl-Messgröße fehlt: nicht zählen. In einer Wiederholung nach maxGapMs verwerfen. */
function lose(
  p: Profile,
  st: EngineState,
  dt: number,
  cfg: EngineConfig,
): EngineState {
  st.quality = "none";
  st.lostFrames += 1;
  st.values = {};
  if (st.phase !== "work") return st;
  st.gapMs += dt;
  if (st.gapMs > cfg.maxGapMs) {
    return {
      ...st,
      phase: "top",
      startedAt: null,
      turnAt: null,
      turnVal: null,
      extremes: {},
      unreliable: [],
      gapMs: 0,
      dropouts: st.dropouts + 1,
    };
  }
  return st;
}

/** Kalibrierung aus den Referenzwiederholungen berechnen (Median, robust gegen Ausreißer) */
export function calibrationFrom(
  p: Profile,
  reps: RepRecord[],
  date = new Date().toISOString(),
): Calibration | null {
  const refs = reps.filter((r) => r.reference && r.counter === "primary");
  if (refs.length < 3) return null;
  const med = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const top = med(refs.map((r) => r.start));
  const bottom = med(refs.map((r) => r.turn));
  const reference: Calibration["reference"] = {};
  for (const m of p.metrics) {
    const vals = refs
      .map((r) => r.extremes[m])
      .filter((e): e is NonNullable<typeof e> => !!e);
    if (vals.length >= 2)
      reference[m] = {
        min: med(vals.map((e) => e.min)),
        max: med(vals.map((e) => e.max)),
      };
  }
  return {
    profileId: p.id,
    date,
    top,
    bottom,
    rom: Math.abs(top - bottom),
    reference,
    reps: refs.length,
  };
}
