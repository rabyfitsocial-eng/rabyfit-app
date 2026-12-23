/**
 * Bewegungsabläufe als einfache Seitenansicht (eigene Darstellung, keine fremden Vorlagen).
 * Jede Bewegung besteht aus zwei Schlüsselposen A und B. Die App blendet weich zwischen beiden hin und her.
 *
 * Winkel in Grad, absolut: 0 = nach oben, 90 = nach vorn (rechts), 180 = nach unten, -90 = nach hinten.
 * Die Figur schaut nach rechts. Wurzel ist der Knöchel des vorderen Beins.
 */
import { exerciseById, type Pattern } from './exercises';

export const SEG = { shin: 36, thigh: 38, torso: 50, upperArm: 27, forearm: 25, neck: 13, head: 10 } as const;
export const GROUND = 196;

export type Pose = {
  /** Knöchel vorderes Bein */
  ax: number;
  ay: number;
  shin: number;
  thigh: number;
  torso: number;
  upperArm: number;
  forearm: number;
  /** Hinteres Bein, von der Hüfte nach unten. Fehlt es, steht es deckungsgleich mit dem vorderen. */
  thigh2?: number;
  shin2?: number;
  /** Fußrichtung (90 = flach nach vorn) */
  foot?: number;
  /** Hinterer Fuß. Ohne Angabe steht er rechtwinklig zum hinteren Unterschenkel. */
  foot2?: number;
  /** Hinterer Arm. Fehlt er, bewegt er sich mit dem vorderen. */
  upperArm2?: number;
  forearm2?: number;
  /** Richtung von Hals und Kopf. Fehlt sie, folgt der Kopf dem Rumpf. */
  neck?: number;
  /** Fester Hüftpunkt (Rückenlage). Dann gehen beide Beine von der Hüfte aus. */
  px?: number;
  py?: number;
  /** Fester Griffpunkt (Boden, Stange). Dann richtet sich der Arm danach aus. */
  hx?: number;
  hy?: number;
};

export type Prop = 'none' | 'bar' | 'dumbbell' | 'pullupBar' | 'bench' | 'chair';
export type Segment = 'shin' | 'thigh' | 'torso' | 'arm';

export type Move = {
  a: Pose;
  b: Pose;
  /** Dauer eines Hin-und-zurück in ms */
  cycleMs: number;
  /** Halteübung: nur leichtes Atmen statt voller Bewegung */
  hold?: boolean;
  prop: Prop;
  /** Körperteile, die farbig hervorgehoben werden */
  focus: Segment[];
};

const stand: Pose = { ax: 100, ay: GROUND, shin: 0, thigh: 0, torso: 0, upperArm: 180, forearm: 180 };
const P = (o: Partial<Pose>): Pose => ({ ...stand, ...o });

const BY_PATTERN: Record<Pattern, Move> = {
  squat: {
    a: P({ upperArm: 120, forearm: 60 }),
    b: P({ shin: 32, thigh: -80, torso: 38, neck: 18, upperArm: 95, forearm: 85 }),
    cycleMs: 2800,
    prop: 'none',
    focus: ['thigh'],
  },
  hinge: {
    a: P({ ax: 110 }),
    b: P({ ax: 110, shin: 10, thigh: -22, torso: 80, upperArm: 180, forearm: 180 }),
    cycleMs: 3000,
    prop: 'none',
    focus: ['thigh', 'torso'],
  },
  push_h: {
    a: P({ ax: 30, ay: GROUND - 11, shin: 72, thigh: 72, torso: 72, hx: 148, hy: GROUND, foot: 150 }),
    b: P({ ax: 30, ay: GROUND - 11, shin: 83, thigh: 83, torso: 83, hx: 148, hy: GROUND, foot: 150 }),
    cycleMs: 2600,
    prop: 'none',
    focus: ['torso', 'arm'],
  },
  push_v: {
    a: P({ upperArm: 170, forearm: 0 }),
    b: P({ upperArm: 5, forearm: 0 }),
    cycleMs: 2600,
    prop: 'dumbbell',
    focus: ['arm'],
  },
  pull_h: {
    a: P({ ax: 112, shin: 12, thigh: -15, torso: 70, upperArm: 180, forearm: 180 }),
    b: P({ ax: 112, shin: 12, thigh: -15, torso: 70, upperArm: 235, forearm: 150 }),
    cycleMs: 2400,
    prop: 'dumbbell',
    focus: ['arm', 'torso'],
  },
  pull_v: {
    a: P({ ay: 184, foot: 150, hx: 104, hy: 14 }),
    b: P({ ay: 156, shin: -20, thigh: 0, foot: 150, hx: 104, hy: 14 }),
    cycleMs: 2800,
    prop: 'pullupBar',
    focus: ['arm', 'torso'],
  },
  lunge: {
    a: P({ ax: 120, thigh: -8, shin: 0, thigh2: 200, shin2: 200, foot2: 110 }),
    b: P({ ax: 120, shin: 12, thigh: -82, torso: 0, thigh2: 175, shin2: 285, foot2: 150 }),
    cycleMs: 2800,
    prop: 'none',
    focus: ['thigh'],
  },
  calf: {
    a: P({}),
    b: P({ ay: GROUND - 10, foot: 135 }),
    cycleMs: 1800,
    prop: 'none',
    focus: ['shin'],
  },
  core: {
    // Unterarmstütz
    a: P({ ax: 30, ay: GROUND - 11, shin: 83, thigh: 83, torso: 83, upperArm: 180, forearm: 90, foot: 150 }),
    b: P({ ax: 30, ay: GROUND - 11, shin: 82, thigh: 82, torso: 84, upperArm: 180, forearm: 90, foot: 150 }),
    cycleMs: 3000,
    hold: true,
    prop: 'none',
    focus: ['torso'],
  },
  arms: {
    a: P({ upperArm: 180, forearm: 180 }),
    b: P({ upperArm: 175, forearm: 20 }),
    cycleMs: 2200,
    prop: 'dumbbell',
    focus: ['arm'],
  },
  power: {
    a: P({ shin: 28, thigh: -70, torso: 45, neck: 25, upperArm: 230, forearm: 220 }),
    b: P({ ay: GROUND - 20, shin: -5, thigh: 0, torso: 5, upperArm: 40, forearm: 20, foot: 150 }),
    cycleMs: 1600,
    prop: 'none',
    focus: ['thigh'],
  },
  speed: {
    a: P({ shin: 20, thigh: 10, torso: 20, thigh2: 140, shin2: 230, upperArm: 140, forearm: 60, upperArm2: 220, forearm2: 150 }),
    b: P({ shin: -20, thigh: -30, torso: 20, thigh2: 200, shin2: 230, upperArm: 220, forearm: 150, upperArm2: 140, forearm2: 60 }),
    cycleMs: 900,
    prop: 'none',
    focus: ['thigh', 'shin'],
  },
  conditioning: {
    a: P({ shin: 15, thigh: -30, torso: 25, thigh2: 150, shin2: 212, upperArm: 120, forearm: 60, upperArm2: 220, forearm2: 150 }),
    b: P({ shin: -10, thigh: -10, torso: 15, thigh2: 205, shin2: 228, upperArm: 220, forearm: 150, upperArm2: 120, forearm2: 60 }),
    cycleMs: 1100,
    prop: 'none',
    focus: ['thigh'],
  },
  combat: {
    a: P({ thigh2: 200, shin2: 195, upperArm: 140, forearm: 20 }),
    b: P({ thigh2: 200, shin2: 195, torso: 10, upperArm: 90, forearm: 90, upperArm2: 140, forearm2: 20 }),
    cycleMs: 1000,
    prop: 'none',
    focus: ['arm', 'torso'],
  },
  mobility: {
    a: P({ upperArm: 180, forearm: 180 }),
    b: P({ torso: -8, upperArm: 10, forearm: 0 }),
    cycleMs: 3600,
    prop: 'none',
    focus: ['torso'],
  },
  office: {
    a: P({ upperArm: 180, forearm: 180 }),
    b: P({ torso: -6, upperArm: -10, forearm: -10 }),
    cycleMs: 3600,
    prop: 'none',
    focus: ['torso', 'arm'],
  },
};

/** Eigene Abläufe für Übungen, bei denen das Bewegungsmuster allein nicht passt. */
const BY_EXERCISE: Record<string, Partial<Move>> = {
  back_squat: { a: P({ upperArm: 210, forearm: 10 }), b: P({ shin: 32, thigh: -80, torso: 38, neck: 18, upperArm: 240, forearm: 45 }), prop: 'bar' },
  goblet_squat: { a: P({ upperArm: 160, forearm: 30 }), b: P({ shin: 32, thigh: -80, torso: 34, neck: 15, upperArm: 145, forearm: 35 }), prop: 'dumbbell' },
  deadlift: { prop: 'bar' },
  rdl_db: { prop: 'dumbbell' },
  glute_bridge: {
    // Schultern und Kopf bleiben am Boden, nur die Hüfte hebt sich
    a: P({ ax: 150, shin: -25, thigh: -137, torso: -90, neck: -90, upperArm: 88, forearm: 88 }),
    b: P({ ax: 150, shin: -14, thigh: -110, torso: -110, neck: -90, upperArm: 88, forearm: 88 }),
    cycleMs: 2400,
    focus: ['thigh'],
  },
  bench: {
    a: P({ ax: 150, shin: -10, thigh: -95, torso: -90, upperArm: 0, forearm: 0 }),
    b: P({ ax: 150, shin: -10, thigh: -95, torso: -90, upperArm: 125, forearm: 0 }),
    prop: 'bench',
    focus: ['torso', 'arm'],
  },
  ohp: { prop: 'bar' },
  row_bb: { prop: 'bar' },
  curl: { prop: 'dumbbell' },
  dead_bug: {
    // Gegengleich: vorderes Bein und hinterer Arm strecken sich, die anderen beiden bleiben
    a: P({ px: 106, py: 190, shin: -90, thigh: 180, torso: -90, upperArm: 0, forearm: 0, upperArm2: 0, forearm2: 0, thigh2: 0, shin2: 90, foot: 0, foot2: 0 }),
    b: P({ px: 106, py: 190, shin: -96, thigh: 264, torso: -90, upperArm: 0, forearm: 0, upperArm2: -80, forearm2: -80, thigh2: 0, shin2: 90, foot: 0, foot2: 0 }),
    hold: false,
    cycleMs: 3000,
    focus: ['torso'],
  },
  bird_dog: {
    a: P({ ax: 54, ay: GROUND - 1, shin: 90, thigh: 0, torso: 81, upperArm: 180, forearm: 180, upperArm2: 180, forearm2: 180, thigh2: 180, shin2: 270, foot: 270, foot2: 270 }),
    b: P({ ax: 54, ay: GROUND - 1, shin: 90, thigh: 0, torso: 81, upperArm: 78, forearm: 78, upperArm2: 180, forearm2: 180, thigh2: 268, shin2: 268, foot: 270, foot2: 190 }),
    cycleMs: 3200,
    hold: false,
    focus: ['torso'],
  },
};

// Vorbeugen mit gestreckten Beinen (Beweglichkeitstest, Dehnung hinten)
BY_EXERCISE.mob_hamstring = {
  a: P({ ax: 110, upperArm: 180, forearm: 180 }),
  b: P({ ax: 110, thigh: -8, torso: 115, upperArm: 200, forearm: 200 }),
  cycleMs: 4000,
  focus: ['thigh', 'torso'],
};
// Aufstehen und Hinsetzen auf einen Stuhl
BY_EXERCISE.office_sit_stand = {
  a: P({ upperArm: 135, forearm: 45 }),
  b: P({ shin: 8, thigh: -90, torso: 25, upperArm: 120, forearm: 60 }),
  cycleMs: 2400,
  prop: 'chair',
  focus: ['thigh'],
};
// Einbeinstand (nur für den Level-Test, keine Übung im Katalog)
BY_EXERCISE.test_single_leg = {
  a: P({ thigh2: 125, shin2: 200, upperArm: 160, forearm: 20 }),
  b: P({ thigh2: 122, shin2: 196, torso: 2, upperArm: 158, forearm: 25 }),
  cycleMs: 3000,
  hold: true,
  prop: 'none',
  focus: ['shin', 'thigh'],
};

// Kraftübungen mit dem Muster "core", die keine Halteübungen sind. Die genaue Haltung steht in tools/anatomie/ablaeufe.py.
for (const id of ['back_extension', 'pallof', 'russian_twist']) BY_EXERCISE[id] = { ...BY_EXERCISE[id], hold: false, cycleMs: 3200 };

// Brücken-Varianten nutzen denselben Ablauf
BY_EXERCISE.glute_bridge_single = BY_EXERCISE.glute_bridge;
BY_EXERCISE.hip_thrust = BY_EXERCISE.glute_bridge;
BY_EXERCISE.db_bench = { ...BY_EXERCISE.bench, prop: 'dumbbell' };

export function moveFor(exerciseId: string): Move | null {
  const ex = exerciseById(exerciseId);
  const own = BY_EXERCISE[exerciseId];
  if (!ex) return own?.a && own.b ? ({ cycleMs: 3000, prop: 'none', focus: [], ...own } as Move) : null;
  const base = BY_PATTERN[ex.pattern];
  return { ...base, ...(BY_EXERCISE[exerciseId] ?? {}) };
}

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fehlende Angaben einer Schlüsselpose, damit das Überblenden stimmt */
function fallback(p: Pose, k: keyof Pose): number {
  switch (k) {
    case 'thigh2':
      return p.thigh + 180;
    case 'shin2':
      return p.shin + 180;
    case 'foot':
      return 90;
    case 'foot2':
      return p.shin2 !== undefined ? p.shin2 - 90 : (p.foot ?? 90);
    case 'upperArm2':
      return p.upperArm;
    case 'forearm2':
      return p.forearm;
    case 'neck':
      return p.torso;
    default:
      return 0;
  }
}

/** Aufbau der Sammelbilder aus tools/anatomie: Felder je Zeile und insgesamt, von Pose A nach Pose B */
export const SHEET = { cols: 4, frames: 16 } as const;

/** Fortschritt 0..1 zwischen Pose A und B. Hin und zurück mit sanftem Ein- und Auslaufen. */
function progressAt(m: Move, ms: number): number {
  const phase = (ms % m.cycleMs) / m.cycleMs;
  if (m.hold) return 0.5 + 0.5 * Math.sin(phase * 2 * Math.PI);
  return ease(phase < 0.5 ? phase * 2 : (1 - phase) * 2);
}

/** Feld des Sammelbilds zum Zeitpunkt ms */
export const frameAt = (m: Move, ms: number) => Math.round(progressAt(m, ms) * (SHEET.frames - 1));

/** Pose zum Zeitpunkt ms. Hin und zurück mit sanftem Ein- und Auslaufen. */
export function poseAt(m: Move, ms: number): Pose {
  const t = progressAt(m, ms);
  const out = {} as Pose;
  const keys = new Set([...Object.keys(m.a), ...Object.keys(m.b)]) as Set<keyof Pose>;
  for (const k of keys) {
    out[k] = lerp(m.a[k] ?? fallback(m.a, k), m.b[k] ?? fallback(m.b, k), t);
  }
  return out;
}

type Pt = { x: number; y: number };
const step = (p: Pt, len: number, deg: number): Pt => {
  const r = (deg * Math.PI) / 180;
  return { x: p.x + len * Math.sin(r), y: p.y - len * Math.cos(r) };
};

/** Gelenkpunkte aus einer Pose (Vorwärtskinematik). */
export function joints(p: Pose) {
  let ankle = { x: p.ax, y: p.ay };
  let knee = step(ankle, SEG.shin, p.shin);
  let hip = step(knee, SEG.thigh, p.thigh);
  if (p.px !== undefined && p.py !== undefined) {
    hip = { x: p.px, y: p.py };
    knee = step(hip, SEG.thigh, p.thigh + 180);
    ankle = step(knee, SEG.shin, p.shin + 180);
  }
  const shoulder = step(hip, SEG.torso, p.torso);
  const head = step(shoulder, SEG.neck + SEG.head, p.neck ?? p.torso);
  let elbow = step(shoulder, SEG.upperArm, p.upperArm);
  let hand = step(elbow, SEG.forearm, p.forearm);
  if (p.hx !== undefined && p.hy !== undefined) {
    ({ elbow, hand } = reach(shoulder, { x: p.hx, y: p.hy }));
  }
  let elbow2 = elbow;
  let hand2 = hand;
  if (p.upperArm2 !== undefined) {
    elbow2 = step(shoulder, SEG.upperArm, p.upperArm2);
    hand2 = step(elbow2, SEG.forearm, p.forearm2 ?? p.forearm);
  }
  const knee2 = step(hip, SEG.thigh, p.thigh2 ?? p.thigh + 180);
  const ankle2 = step(knee2, SEG.shin, p.shin2 ?? p.shin + 180);
  const toe = step(ankle, 14, p.foot ?? 90);
  const toe2 = step(ankle2, 14, p.foot2 ?? (p.shin2 !== undefined ? p.shin2 - 90 : (p.foot ?? 90)));
  return { ankle, knee, hip, shoulder, head, elbow, hand, elbow2, hand2, knee2, ankle2, toe, toe2 };
}

/** Zwei-Glieder-Arm, der einen festen Punkt greift. Ellbogen zeigt Richtung Füße (nach hinten/links). */
function reach(s: Pt, target: Pt) {
  const a = SEG.upperArm;
  const b = SEG.forearm;
  const dx = target.x - s.x;
  const dy = target.y - s.y;
  const dist = Math.hypot(dx, dy);
  const d = Math.min(dist, a + b - 0.01);
  const ux = dx / (dist || 1);
  const uy = dy / (dist || 1);
  const hand = { x: s.x + ux * d, y: s.y + uy * d };
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
  // Drehung der Richtung zum Ziel um ang, Ellbogen auf die Seite mit kleinerem x
  const rot = (sign: number) => ({
    x: s.x + a * (ux * Math.cos(sign * ang) - uy * Math.sin(sign * ang)),
    y: s.y + a * (ux * Math.sin(sign * ang) + uy * Math.cos(sign * ang)),
  });
  const e1 = rot(1);
  const e2 = rot(-1);
  return { elbow: e1.x < e2.x ? e1 : e2, hand };
}
