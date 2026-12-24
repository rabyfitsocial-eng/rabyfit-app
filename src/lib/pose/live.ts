/**
 * Live-Messwerte zur laufenden Übung: Phase, Weg und Tempo der Schulter, Zeiten je Wiederholung.
 * Reine Messung ohne Bewertung. Gezählt und bewertet wird weiter in squat.ts und pushup.ts.
 *
 * Meter sind GESCHÄTZT: MediaPipe liefert zusätzlich Körperpunkte in ungefähren Metern. Aus deren
 * Körperlänge und der Länge im Bild ergibt sich der Maßstab. Eine Hantel wird nicht erkannt.
 */
import type { PushupRep } from "./pushup";
import type { VisionKind } from "./rules";
import type { SpecRep } from "./spec";
import type { Landmark, SquatRep } from "./squat";
import type { CheckKey } from "./summary";

export type LivePhase = "ready" | "down" | "hold" | "up";
export const LIVE_PHASES: LivePhase[] = ["ready", "down", "hold", "up"];

/**
 * Gemessen wird ein Punkt: die Schulter, beim Schulterdrücken das Handgelenk.
 * h: Abstand zur Startposition in Metern (0 oder negativ), v: Tempo in m/s, positiv = zurück zum Start.
 * „down“ heißt weg vom Start. Beim Schulterdrücken ist das der Weg nach oben, siehe upward().
 */
export type LiveSample = { t: number; h: number; v: number; phase: LivePhase };

/** Übungen, bei denen die Arbeit vom Start aus nach oben geht */
export const upward = (kind: VisionKind) => kind === "press";

export type LiveRep = {
  /** Zeitraum der Wiederholung, passend zu den Messpunkten */
  from: number;
  to: number;
  /** Weg vom Start */
  downMs: number;
  holdMs: number;
  /** Zurück zum Start */
  upMs: number;
  /** Höchstes Tempo nach oben in m/s (geschätzt) */
  peakUp: number;
  /** Tiefster Knie- bzw. Ellbogenwinkel, beim Schulterdrücken die größte Streckung */
  bottom: number;
  /** Größte Oberkörperneigung (Kniebeuge, Schulterdrücken) bzw. geringste Körperlinie (Liegestütz) */
  body: number;
  /** null = Erkennung unsicher, nicht bewertet */
  marks: { key: CheckKey; ok: boolean | null }[];
};

export type LiveState = {
  samples: LiveSample[];
  phase: LivePhase;
  /** aktuelles Tempo in m/s */
  v: number;
  reps: LiveRep[];
  scales: number[];
  /** Startposition des Messpunkts */
  top: number | null;
  lastT: number | null;
  lastY: number;
  /** Wiederholung ist gezählt, die Person ist aber noch auf dem Weg nach oben */
  closing: boolean;
  upward: boolean;
  acc: {
    from: number;
    down: number;
    hold: number;
    up: number;
    peak: number;
    peakDown: number;
  } | null;
};

export const LIVE = {
  /** Meter unter der Startposition, bis zu denen die Phase „Start“ gilt */
  readyDrop: 0.05,
  /** Dasselbe für die Hand (Schulterdrücken): Sie schwankt an der Schulter stärker, ihr Weg ist länger */
  readyDropHand: 0.1,
  /** Unter diesem Tempo (m/s) gilt die Position als gehalten */
  stillSpeed: 0.05,
  /** So viele Bilder bestimmen den Maßstab, danach bleibt er fest */
  scaleFrames: 20,
  /** Nach einer Lücke in der Erkennung (ms) beginnt die Tempomessung neu */
  maxGap: 400,
  maxSamples: 1200,
} as const;

export const initialLive = (kind: VisionKind = "squat"): LiveState => ({
  upward: upward(kind),
  samples: [],
  phase: "ready",
  v: 0,
  reps: [],
  scales: [],
  top: null,
  lastT: null,
  lastY: 0,
  closing: false,
  acc: null,
});

/** Schulter, Hüfte, Knie, Knöchel je Körperseite */
const CHAIN = { left: [11, 23, 25, 27], right: [12, 24, 26, 28] } as const;

/** Besser sichtbare Seite; bleibt bei der bisherigen, solange der Unterschied klein ist */
export function chooseSide(
  lms: Landmark[],
  prev?: "left" | "right",
): "left" | "right" {
  const sum = (s: "left" | "right") =>
    CHAIN[s].reduce((a, i) => a + (lms[i]?.visibility ?? 0), 0);
  const d =
    sum("left") -
    sum("right") +
    (prev === "left" ? 0.4 : prev === "right" ? -0.4 : 0);
  return d >= 0 ? "left" : "right";
}

/** Länge Schulter–Hüfte–Knie–Knöchel (Schulterdrücken: nur bis zur Hüfte), Einheit wie die Punkte */
export function chainLength(
  lms: Landmark[],
  side: "left" | "right",
  kind: VisionKind = "squat",
) {
  const p = CHAIN[side].slice(0, kind === "press" ? 2 : 4).map((i) => lms[i]);
  let sum = 0;
  for (let i = 1; i < p.length; i++)
    sum += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  return sum;
}

/**
 * Bildpunkte haben x und y jeweils von 0 bis 1. Ohne Korrektur wären Winkel in einem Hochkantbild
 * verzerrt. Danach haben beide Achsen dieselbe Einheit (Bildhöhe).
 */
export const correctAspect = (lms: Landmark[], aspect: number): Landmark[] =>
  aspect > 0 ? lms.map((p) => ({ ...p, x: p.x * aspect })) : lms;

const median = (xs: number[]) =>
  [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Ein Schritt pro Bild. y: Messpunkt, wächst mit dem Abstand vom Start (Einheit Bildhöhe), scale: Meter je Bildhöhe,
 *  extended: Knie bzw. Ellbogen in Startposition. Nur dann wird die Startposition langsam nachgeführt. */
export function stepLive(
  st: LiveState,
  f: { t: number; y: number; scale: number; extended: boolean },
): LiveState {
  const scales =
    st.scales.length < LIVE.scaleFrames && f.scale > 0
      ? [...st.scales, f.scale]
      : st.scales;
  if (!scales.length) return st;
  const scale = median(scales);
  const top =
    st.top === null
      ? f.y
      : f.extended && Math.abs(st.v) < 0.1
        ? st.top + 0.2 * (f.y - st.top)
        : Math.min(st.top, f.y);
  const h = (top - f.y) * scale;
  const dt = st.lastT === null ? 0 : f.t - st.lastT;
  if (st.lastT !== null && dt <= 0) return st;
  const raw =
    dt > 0 && dt <= LIVE.maxGap ? ((st.lastY - f.y) * scale) / (dt / 1000) : 0;
  const v = dt > LIVE.maxGap ? 0 : st.v * 0.6 + raw * 0.4;

  let phase: LivePhase;
  if (h > -(st.upward ? LIVE.readyDropHand : LIVE.readyDrop)) phase = "ready";
  else if (v < -LIVE.stillSpeed) phase = "down";
  else if (v > LIVE.stillSpeed) phase = "up";
  else phase = "hold";

  let acc = st.acc;
  let reps = st.reps;
  if (phase === "ready") acc = null;
  else if (st.closing) {
    // Der Zähler zählt kurz vor dem Stand. Der Rest des Wegs nach oben gehört noch zur Wiederholung.
    if (phase === "up") {
      const r = reps[reps.length - 1];
      reps = [
        ...reps.slice(0, -1),
        {
          ...r,
          to: f.t,
          upMs: r.upMs + dt,
          peakUp: st.upward ? r.peakUp : Math.max(r.peakUp, v),
        },
      ];
    }
  } else {
    acc = acc
      ? { ...acc }
      : {
          from: st.lastT ?? f.t,
          down: 0,
          hold: 0,
          up: 0,
          peak: 0,
          peakDown: 0,
        };
    if (phase === "down") acc.down += dt;
    if (phase === "hold") acc.hold += dt;
    if (phase === "up") acc.up += dt;
    acc.peak = Math.max(acc.peak, v);
    acc.peakDown = Math.max(acc.peakDown, -v);
  }
  return {
    ...st,
    scales,
    reps,
    closing: st.closing && phase === "up",
    top,
    v,
    phase,
    acc,
    lastT: f.t,
    lastY: f.y,
    samples: [
      ...st.samples.slice(-LIVE.maxSamples + 1),
      { t: f.t, h, v, phase },
    ],
  };
}

/** Schließt eine Wiederholung ab, sobald der Zähler (squat.ts, pushup.ts) sie gezählt hat. */
export function closeRep(
  st: LiveState,
  kind: VisionKind,
  rep: SquatRep | PushupRep | SpecRep,
): LiveState {
  const to = st.lastT ?? 0;
  const press = kind === "press" ? (rep as SpecRep) : null;
  const squat = kind === "squat" ? (rep as SquatRep) : null;
  const push = kind === "pushup" ? (rep as PushupRep) : null;
  const mark = (key: CheckKey, ...cues: string[]) => ({
    key,
    ok: rep.rated
      ? !(rep.cues as string[]).some((c) => cues.includes(c))
      : null,
  });
  // Steht die Person schon wieder oben, ist acc leer: dann aus den Messpunkten seit der letzten Wiederholung
  const since = st.reps.length ? st.reps[st.reps.length - 1].to : -Infinity;
  let own = st.samples.filter((s) => s.t > since);
  // Nur der letzte zusammenhängende Weg zählt, ein abgebrochener Versuch davor gehört nicht dazu
  const end = own.map((s) => s.phase !== "ready").lastIndexOf(true);
  const start = own
    .slice(0, end + 1)
    .map((s) => s.phase === "ready")
    .lastIndexOf(true);
  own = own.slice(Math.max(0, start), end + 1);
  const active = own.filter((s) => s.phase !== "ready");
  const time = (p: LivePhase) =>
    own.reduce(
      (a, s, i) => (i && s.phase === p ? a + s.t - own[i - 1].t : a),
      0,
    );
  const live: LiveRep = {
    from: st.acc?.from ?? active[0]?.t ?? to,
    to,
    downMs: press ? (st.acc?.down ?? time("down")) : (squat ?? push)!.downMs,
    holdMs: st.acc?.hold ?? time("hold"),
    upMs: st.acc?.up ?? time("up"),
    peakUp: press
      ? (st.acc?.peakDown ?? Math.max(0, ...own.map((s) => -s.v)))
      : (st.acc?.peak ?? Math.max(0, ...own.map((s) => s.v))),
    bottom: press
      ? Math.round(press.extremes.lockout?.max ?? 0)
      : squat
        ? squat.minKnee
        : push!.minElbow,
    body: press
      ? Math.round(press.extremes.trunk?.max ?? 0)
      : squat
        ? squat.maxLean
        : push!.minBodyLine,
    marks: press
      ? []
      : [
          mark("depth", "goDeeper"),
          // Oberkörper: Vergleich mit der eigenen Referenz. Tempo wird nur gemessen, nicht bewertet.
          squat
            ? mark("trunkChange", "chestUp")
            : mark("bodyLine", "hipsSag", "hipsHigh"),
        ],
  };
  return {
    ...st,
    acc: null,
    closing: st.phase === "up",
    reps: [...st.reps, live],
  };
}
