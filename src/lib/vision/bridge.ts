/**
 * Verbindet den personalisierten Rechenkern (engine/evaluate) mit der Live-Analyse-Ansicht.
 * Der Rechenkern zählt und bewertet. Die Ansicht (Körperlinien, Phasen, Kurve, Werte je Wiederholung)
 * bleibt unverändert und bekommt die Ergebnisse in ihrem gewohnten Format.
 */
import type { PushupRep } from "../pose/pushup";
import type { SquatRep } from "../pose/squat";
import type { CheckKey, CheckResult, SetSummary } from "../pose/summary";
import type { RepRecord } from "./engine";
import type { RepEvaluation, VisionSummary } from "./evaluate";

/** Hüftabweichung (Anteil der Linienlänge) als ungefährer Körperlinien-Winkel, Hüfte in der Mitte: 0,09 ≈ 160° */
export const offsetToLineDeg = (off: number) =>
  Math.round(180 - (2 * Math.atan(2 * Math.abs(off)) * 180) / Math.PI);

const round = (v: number | undefined, fallback: number) =>
  v === undefined ? fallback : Math.round(v);

/** Gezählte Wiederholung im Format der Live-Analyse. rated = false: nur gezählt, keine Markierung. */
export function legacyRep(
  kind: "squat" | "pushup",
  rec: RepRecord,
  ev: RepEvaluation | undefined,
): SquatRep | PushupRep {
  const target = (key: string) =>
    ev?.targets.find((x) => x.key === key)?.status;
  const change = (key: string) =>
    ev?.changes.find((x) => x.key === key)?.status;
  const rated =
    !!ev &&
    !rec.reference &&
    rec.counter === "primary" &&
    [
      ...ev.targets.map((x) => x.status),
      ...ev.changes.map((x) => x.status),
    ].some((s) => s !== "notMeasured");
  const e = rec.extremes;
  if (kind === "squat") {
    const cues: SquatRep["cues"] = [];
    if (target("depth") === "outsideTarget") cues.push("goDeeper");
    if (change("trunk") === "changed") cues.push("chestUp");
    return {
      minKnee: round(e.kneeAngle?.min, rec.turn),
      minThigh: round(e.thighSlope?.min, 0),
      maxLean: round(e.trunkLean?.max, 0),
      downMs: rec.downMs,
      cues,
      rated,
    };
  }
  const off = e.hipOffset
    ? Math.abs(e.hipOffset.max) >= Math.abs(e.hipOffset.min)
      ? e.hipOffset.max
      : e.hipOffset.min
    : 0;
  const lineOff = target("bodyLine") === "outsideTarget";
  const cues: PushupRep["cues"] = [];
  if (target("depth") === "outsideTarget") cues.push("goDeeper");
  if (lineOff) cues.push(off > 0 ? "hipsSag" : "hipsHigh");
  return {
    minElbow: round(e.elbowAngle?.min, rec.turn),
    minBodyLine: offsetToLineDeg(off),
    hip: !lineOff ? "line" : off > 0 ? "low" : "high",
    downMs: rec.downMs,
    cues,
    rated,
  };
}

const KEYS: Record<string, CheckKey> = {
  depth: "depth",
  trunk: "trunkChange",
  bodyLine: "bodyLine",
};

/** Auswertung des Satzes im Format der Auswertungs-Seite. Tempo wird nicht bewertet (nur Info). */
export function toSetSummary(
  kind: "squat" | "pushup",
  vs: VisionSummary,
): SetSummary {
  const checks: CheckResult[] = [];
  const limits: NonNullable<SetSummary["limits"]> = {};
  for (const c of vs.checks) {
    const key = KEYS[c.key];
    if (!key) continue;
    const status: CheckResult["status"] = !c.measured
      ? "notMeasured"
      : c.ok >= Math.ceil(c.measured * 0.8)
        ? "ok"
        : "hint";
    checks.push({
      key,
      status,
      inRange: c.ok,
      total: c.measured,
      fromRep: status === "hint" ? c.firstOff : undefined,
    });
    if (c.limit !== undefined && c.source)
      limits[key] = { value: c.limit, source: c.source };
  }
  const rated = Math.max(0, ...checks.map((c) => c.total));
  const firstHint = checks.find((c) => c.status === "hint");
  const tip: SetSummary["tip"] = !rated
    ? "noRating"
    : firstHint
      ? firstHint.key
      : "keepGoing";
  const turns = vs.turns.map((v) => Math.round(v));
  return {
    kind,
    reps: vs.reps,
    rated,
    checks,
    tip,
    avgBottom: turns.length
      ? Math.round(turns.reduce((a, b) => a + b, 0) / turns.length)
      : null,
    avgDownMs: vs.avgDownMs,
    bottoms: turns,
    profileId: vs.profileId,
    calibrated: vs.calibrated,
    dropouts: vs.dropouts,
    limits,
  };
}
