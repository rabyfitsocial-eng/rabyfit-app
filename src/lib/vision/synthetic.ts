/**
 * Künstliche Testpersonen für die Qualitätssicherung von RABYFIT Vision.
 *
 * Erzeugt Körperpunkte (wie MediaPipe) für Kniebeuge und Liegestütz mit verschiedenen Körperproportionen,
 * Kamerawinkeln, Bildformaten, „Licht“ (Messrauschen, Sichtbarkeit) und „Kleidung“ (unsichere Hüfte/Knie).
 * Die wahren Winkel sind bekannt, daher lassen sich Zählgenauigkeit, Winkelabweichung, falsche Hinweise und
 * Erkennungsausfälle getrennt messen.
 *
 * WICHTIG: Das ist eine Simulation. Sie prüft die Rechenlogik, ersetzt aber keine echten Testvideos.
 */
import type { Pt } from "./geometry";

export type Proportions = {
  shank: number;
  thigh: number;
  torso: number;
  upperArm: number;
  forearm: number;
};

export const BODIES: Record<string, Proportions> = {
  durchschnitt: {
    shank: 0.25,
    thigh: 0.25,
    torso: 0.3,
    upperArm: 0.17,
    forearm: 0.15,
  },
  langeOberschenkel: {
    shank: 0.23,
    thigh: 0.29,
    torso: 0.27,
    upperArm: 0.17,
    forearm: 0.15,
  },
  kurzeOberschenkel: {
    shank: 0.26,
    thigh: 0.21,
    torso: 0.32,
    upperArm: 0.16,
    forearm: 0.15,
  },
  langeArme: {
    shank: 0.25,
    thigh: 0.25,
    torso: 0.3,
    upperArm: 0.2,
    forearm: 0.18,
  },
};

export type Camera = {
  /** Drehung der Kamera aus der reinen Seitenansicht (Grad) */
  yaw: number;
  /** Schräg gehaltenes Handy (Grad) */
  roll: number;
  /** Bildseitenverhältnis Breite/Höhe, z. B. 9/16 (hochkant) */
  aspect: number;
};

export type Conditions = {
  /** Messrauschen in Bildanteilen */
  jitter: number;
  /** Grundsichtbarkeit */
  visibility: number;
  /** Zusätzliches Rauschen und geringere Sichtbarkeit an Hüfte und Knie (weite Kleidung) */
  baggy: boolean;
  /** Anteil der Bilder ohne Erkennung */
  dropRate: number;
};

export const LIGHT = {
  gut: { jitter: 0.002, visibility: 0.95 },
  dunkel: { jitter: 0.006, visibility: 0.75 },
  gegenlicht: { jitter: 0.01, visibility: 0.65 },
};

type V2 = { x: number; y: number }; // Körperebene, y nach oben, Einheit = Körpergröße-Anteil

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Zufall mit festem Startwert, damit Tests reproduzierbar sind */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const gauss = (r: () => number) =>
  Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

export type SquatTruth = {
  knee: number;
  thighSlope: number;
  trunkLean: number;
};

/** Kniebeuge-Pose in der Körperebene. variantLean: Zusatzneigung (z. B. Low-Bar +10°, Front −8°) */
export function squatPose(
  b: Proportions,
  knee: number,
  variantLean = 0,
): { pts: Record<string, V2>; truth: SquatTruth } {
  const phi = 180 - knee;
  const a = phi * 0.35; // Schienbein neigt sich mit
  const ankle = { x: 0, y: 0 };
  const kneeP = {
    x: ankle.x + b.shank * Math.sin(rad(a)),
    y: ankle.y + b.shank * Math.cos(rad(a)),
  };
  const w = a - phi;
  const hip = {
    x: kneeP.x + b.thigh * Math.sin(rad(w)),
    y: kneeP.y + b.thigh * Math.cos(rad(w)),
  };
  // Schulter etwa über dem Mittelfuß halten (Gleichgewicht), plus Variante
  const want = 0.03 - hip.x;
  const lean = Math.max(
    0,
    Math.min(
      80,
      deg(Math.asin(Math.max(-1, Math.min(1, want / b.torso)))) +
        variantLean * (phi / 100),
    ),
  );
  const sh = {
    x: hip.x + b.torso * Math.sin(rad(lean)),
    y: hip.y + b.torso * Math.cos(rad(lean)),
  };
  const el = { x: sh.x + 0.05, y: sh.y - b.upperArm * 0.9 };
  const wr = { x: el.x + 0.08, y: el.y + 0.02 };
  const thigh = deg(Math.atan2(hip.y - kneeP.y, Math.abs(hip.x - kneeP.x)));
  return {
    pts: { ankle, knee: kneeP, hip, shoulder: sh, elbow: el, wrist: wr },
    truth: { knee, thighSlope: thigh, trunkLean: lean },
  };
}

export type PushTruth = { elbow: number; hipOffset: number };

/** Liegestütz-Pose. incline: Hände erhöht (Grad Körperneigung zusätzlich). kneeMode: Knie am Boden. sag: Hüftabweichung relativ */
export function pushPose(
  b: Proportions,
  elbow: number,
  opts: { incline?: number; kneeMode?: boolean; sag?: number } = {},
) {
  const handY = opts.incline ? 0.25 : 0;
  const wr = { x: 0, y: handY };
  const el = { x: 0, y: handY + b.forearm };
  const t = rad(elbow);
  const sh = {
    x: el.x - Math.sin(t) * b.upperArm,
    y: el.y - Math.cos(t) * b.upperArm,
  };
  const len = opts.kneeMode ? b.torso + b.thigh : b.torso + b.thigh + b.shank;
  const beta = Math.asin(Math.max(-1, Math.min(1, sh.y / len)));
  const foot = { x: sh.x - len * Math.cos(beta), y: 0 };
  const frac = b.torso / len;
  const lx = sh.x + (foot.x - sh.x) * frac,
    ly = sh.y + (foot.y - sh.y) * frac;
  // Normale zur Linie Schulter–Fuß, die nach unten zeigt
  const dx = (foot.x - sh.x) / len,
    dy = (foot.y - sh.y) / len;
  let nx = -dy,
    ny = dx;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const sag = opts.sag ?? 0;
  const hip = { x: lx + nx * sag * len, y: ly + ny * sag * len };
  let knee: V2, ankle: V2;
  if (opts.kneeMode) {
    knee = foot;
    ankle = { x: foot.x - b.shank * 0.7, y: b.shank * 0.7 };
  } else {
    const kf = (b.torso + b.thigh) / len;
    knee = { x: sh.x + (foot.x - sh.x) * kf, y: sh.y + (foot.y - sh.y) * kf };
    ankle = foot;
  }
  return {
    pts: { wrist: wr, elbow: el, shoulder: sh, hip, knee, ankle },
    truth: { elbow, hipOffset: sag },
  };
}

const IDX: Record<string, [number, number]> = {
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
};

/** Körperebene → MediaPipe-ähnliche Bildpunkte (normiert je Achse) */
export function project(
  pts: Record<string, V2>,
  cam: Camera,
  cond: Conditions,
  r: () => number,
  nearSide: "left" | "right" = "left",
): Pt[] | null {
  if (r() < cond.dropRate) return null;
  const lms: Pt[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    visibility: 0.05,
  }));
  // Wie ein Mensch, der das Handy so hinstellt, dass er ganz ins Bild passt: höchstens 75 % der Höhe, 85 % der Breite
  const xs = Object.values(pts).map((p) => p.x),
    ys = Object.values(pts).map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs) + 0.1,
    h = Math.max(...ys) - Math.min(...ys) + 0.1;
  const scale = Math.min(0.75 / Math.max(h, 0.9), (0.85 * cam.aspect) / w);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = rad(cam.yaw),
    cr = rad(cam.roll);
  for (const [name, p] of Object.entries(pts)) {
    // Drehung um die Hochachse: waagerechte Strecken werden kürzer, die andere Körperseite rückt seitlich
    for (const sideIdx of [0, 1]) {
      const depth = sideIdx === 0 ? 0 : 0.11; // Abstand der Körperseiten (Hüftgelenke ca. 0,38 × Rumpflänge)
      let x = (p.x - cx) * Math.cos(cy) + depth * Math.sin(cy);
      let y = p.y;
      // Rollen um die Bildmitte
      const rx = x * Math.cos(cr) - y * Math.sin(cr);
      const ry = x * Math.sin(cr) + y * Math.cos(cr);
      x = rx;
      y = ry;
      const px = x * scale; // in Bildhöhen
      const py = y * scale;
      const near = (nearSide === "left") === (sideIdx === 0);
      const bag = cond.baggy && (name === "hip" || name === "knee");
      const jit = cond.jitter * (bag ? 3 : 1);
      const vis = Math.max(
        0,
        Math.min(
          1,
          (near ? cond.visibility : cond.visibility * 0.5) -
            (bag ? 0.12 : 0) +
            gauss(r) * 0.04,
        ),
      );
      lms[IDX[name][sideIdx]] = {
        x: 0.5 + px / cam.aspect + gauss(r) * jit,
        y: 0.9 - py + gauss(r) * jit,
        visibility: vis,
      };
    }
  }
  return lms;
}

/** Bewegungsablauf: von oben nach unten und zurück (Kosinus), mit Pause oben */
export function trajectory(
  top: number,
  bottom: number,
  reps: number,
  downMs = 1200,
  upMs = 1000,
  pauseMs = 600,
  stepMs = 60,
  r?: () => number,
) {
  const frames: { t: number; v: number; rep: number }[] = [];
  let t = 0;
  const push = (v: number, rep: number) => {
    frames.push({ t, v, rep });
    t += stepMs + (r ? (r() - 0.5) * 20 : 0);
  };
  for (let i = 0; i < 8; i++) push(top, 0);
  for (let k = 1; k <= reps; k++) {
    for (let s = 0; s < downMs; s += stepMs)
      push(
        top + ((bottom - top) * (1 - Math.cos((Math.PI * s) / downMs))) / 2,
        k,
      );
    for (let s = 0; s < upMs; s += stepMs)
      push(
        bottom + ((top - bottom) * (1 - Math.cos((Math.PI * s) / upMs))) / 2,
        k,
      );
    for (let s = 0; s < pauseMs; s += stepMs) push(top, k);
  }
  return frames;
}
