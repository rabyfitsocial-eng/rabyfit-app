/**
 * Eigene menschliche Figur in Seitenansicht für die Bewegungsabläufe.
 * Rechnet eine Pose in gefüllte Flächen um (Kopf, Haare, Shirt, Hose, Schuhe). Keine fremden Vorlagen.
 * Reine Rechnung ohne React, damit sie sich testen lässt.
 */
import { joints, type Pose, type Segment } from "./moves";

type Pt = { x: number; y: number };
export type Shape = { d: string; fill: string; opacity?: number };

const COL = {
  skin: "#A8714A",
  skinFar: "#74492F",
  hair: "#4A2F20",
  shirt: "#6E5846",
  shirtFar: "#4F3E31",
  shorts: "#4A3A2F",
  shortsFar: "#382B22",
  shoe: "#D9CBB8",
  shoeFar: "#8F8070",
};

const n = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Pt) => `${n(p.x)} ${n(p.y)}`;
const mix = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Örtliches Koordinatensystem: u entlang der Achse, v quer dazu */
function frame(o: Pt, u: Pt, v: Pt) {
  return (a: number, b: number): Pt => ({
    x: o.x + u.x * a + v.x * b,
    y: o.y + u.y * a + v.y * b,
  });
}
/** Achse in Gradrichtung (0 = oben), v zeigt bei stehender Figur nach vorn */
function axis(o: Pt, deg: number) {
  const r = (deg * Math.PI) / 180;
  return frame(
    o,
    { x: Math.sin(r), y: -Math.cos(r) },
    { x: Math.cos(r), y: Math.sin(r) },
  );
}

/** Körperteil mit runden Enden: r1 am Anfang, rm in der Mitte (Muskelbauch), r2 am Ende */
function limb(a: Pt, b: Pt, r1: number, rm: number, r2: number) {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const at = frame(a, u, { x: -u.y, y: u.x });
  // Kontrollpunkt so, dass die Kurve in der Mitte genau rm breit ist
  const c = 2 * rm - (r1 + r2) / 2;
  return [
    `M${pt(at(0, r1))}`,
    `Q${pt(at(len / 2, c))} ${pt(at(len, r2))}`,
    `A${r2} ${r2} 0 0 0 ${pt(at(len, -r2))}`,
    `Q${pt(at(len / 2, -c))} ${pt(at(0, -r1))}`,
    `A${r1} ${r1} 0 0 0 ${pt(at(0, r1))}Z`,
  ].join("");
}

/** Weiche geschlossene Linie durch die Punkte */
function blob(p: Pt[]) {
  const k = p.length;
  let d = `M${pt(p[0])}`;
  for (let i = 0; i < k; i++) {
    const a = p[(i + k - 1) % k];
    const b = p[i];
    const c = p[(i + 1) % k];
    const e = p[(i + 2) % k];
    d += `C${pt({ x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 })} ${pt({ x: c.x - (e.x - b.x) / 6, y: c.y - (e.y - b.y) / 6 })} ${pt(c)}`;
  }
  return `${d}Z`;
}

function shoe(ankle: Pt, toe: Pt) {
  const len = Math.hypot(toe.x - ankle.x, toe.y - ankle.y) || 1;
  const u = { x: (toe.x - ankle.x) / len, y: (toe.y - ankle.y) / len };
  const at = frame(ankle, u, { x: -u.y, y: u.x });
  return `M${pt(at(-6, 5))}Q${pt(at(-7.5, -2))} ${pt(at(-4, -5))}L${pt(at(4, -5))}Q${pt(at(8, -1))} ${pt(at(13, 0))}Q${pt(at(17, 1))} ${pt(at(16, 5))}Z`;
}

/** Alle Flächen der Figur, von hinten nach vorn. `color` markiert die arbeitenden Körperteile. */
export function figure(p: Pose, focus: Segment[], color: string): Shape[] {
  const j = joints(p);
  const out: Shape[] = [];
  const add = (d: string, fill: string, opacity?: number) =>
    out.push({ d, fill, ...(opacity ? { opacity } : {}) });
  const on = (s: Segment) => focus.includes(s);

  const arm = (elbow: Pt, hand: Pt, far: boolean) => {
    const skin = far ? COL.skinFar : COL.skin;
    add(limb(elbow, hand, 4, 4.3, 2.7), skin);
    add(limb(hand, mix(elbow, hand, 1.14), 3.4, 3.8, 2.8), skin);
    add(limb(j.shoulder, elbow, 5.6, 5.4, 4), skin);
    // Ärmel
    add(
      limb(j.shoulder, mix(j.shoulder, elbow, 0.5), 6.4, 6.4, 6),
      far ? COL.shirtFar : COL.shirt,
    );
    if (on("arm") && !far) {
      add(limb(mix(j.shoulder, elbow, 0.1), mix(j.shoulder, elbow, 0.88), 3.6, 4.6, 2.6), color, 0.92);
      add(limb(mix(elbow, hand, 0.12), mix(elbow, hand, 0.75), 2.4, 3.2, 1.6), color, 0.55);
    }
  };
  const leg = (knee: Pt, ankle: Pt, toe: Pt, far: boolean) => {
    const skin = far ? COL.skinFar : COL.skin;
    add(limb(knee, ankle, 5.4, 6.2, 3.4), skin);
    add(shoe(ankle, toe), far ? COL.shoeFar : COL.shoe);
    add(limb(j.hip, knee, 9, 8.2, 5.8), skin);
    // Kurze Hose
    add(
      limb(j.hip, mix(j.hip, knee, 0.55), 9.4, 9.2, 8.6),
      far ? COL.shortsFar : COL.shorts,
    );
    if (on("thigh") && !far)
      add(limb(mix(j.hip, knee, 0.12), mix(j.hip, knee, 0.9), 4.5, 6.8, 3.4), color, 0.92);
    if (on("shin") && !far)
      add(limb(mix(knee, ankle, 0.1), mix(knee, ankle, 0.8), 3, 5, 2), color, 0.92);
  };

  arm(j.elbow2, j.hand2, true);
  leg(j.knee2, j.ankle2, j.toe2, true);

  // Hals und Kopf (Blick nach vorn)
  add(limb(j.shoulder, j.head, 5, 4.4, 4.6), COL.skin);
  const h = axis(j.head, p.neck ?? p.torso);
  add(
    blob([
      h(10, 0), h(8, 6), h(3, 8.2), h(0.5, 10), h(-1.5, 8.4),
      h(-5, 7.6), h(-8.5, 5), h(-8, 0), h(-5, -6), h(1, -8.6), h(7, -6.5),
    ]),
    COL.skin,
  );
  add(
    blob([
      h(11, 0), h(9.5, 6), h(5.5, 7.6), h(4, 3), h(1, 1.4),
      h(-3, -1.6), h(-6.5, -4.6), h(-2, -9), h(5, -8.8),
    ]),
    COL.hair,
  );
  add(limb(h(0.4, -1), h(-2.2, -0.6), 1.5, 1.6, 1.2), COL.skinFar);

  // Rumpf im Profil: Brust vorn, leichter Rückenbogen, Gesäß hinten
  const b = axis(j.hip, p.torso);
  add(
    blob([
      b(-3, 6), b(8, 7.4), b(20, 7.4), b(33, 9.6), b(43, 9), b(51, 4.5),
      b(54, -1.5), b(49, -7.5), b(38, -9.6), b(24, -7.4), b(12, -7.2), b(2, -9.6), b(-5, -6),
    ]),
    COL.shirt,
  );
  if (on("torso"))
    add(
      blob([b(12, 4.6), b(24, 5), b(34, 7), b(43, 5.6), b(46, -2), b(38, -6.4), b(24, -4.6), b(12, -4.4)]),
      color,
      0.88,
    );
  leg(j.knee, j.ankle, j.toe, false);
  // Hosenbund über dem Shirt
  add(blob([b(-6, 6), b(5, 8.2), b(8, 0), b(5, -9.6), b(-5, -9), b(-9, 0)]), COL.shorts);
  arm(j.elbow, j.hand, false);
  return out;
}
