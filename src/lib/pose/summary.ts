/**
 * Auswertung nach dem Satz: nachvollziehbare Einzelbewertungen statt Prozent-Score.
 * Jede Prüfung sagt, wie viele Wiederholungen im Zielbereich lagen, oder ehrlich „nicht messbar“.
 */
import type { SpecRep } from "./spec";
import type { PushupRep } from "./pushup";
import type { VisionKind } from "./rules";
import type { SquatRep } from "./squat";

export type CheckKey = "depth" | "trunk" | "trunkChange" | "tempo" | "kneeTrack" | "bodyLine";
export type CheckResult = {
  key: CheckKey;
  status: "ok" | "hint" | "notMeasured";
  inRange: number;
  total: number;
  fromRep?: number;
};

export type SetSummary = {
  kind: VisionKind;
  reps: number;
  /** Wiederholungen, die bewertet werden konnten (gute Erkennung) */
  rated: number;
  checks: CheckResult[];
  /** Kurzer Tipp für den nächsten Satz (i18n-Schlüssel) */
  tip: CheckKey | "keepGoing" | "noRating" | "measureOnly";
  /** Kennzahlen zum Anzeigen */
  avgBottom: number | null;
  avgDownMs: number | null;
  /** Tiefster (Schulterdrücken: größter) Wert je Wiederholung (Knie bzw. Ellbogen), für das Balkendiagramm */
  bottoms: number[];
  /** Personalisierter Rechenkern: gewähltes Profil, Kalibrierung, verworfene Wiederholungen, Herkunft der Zielwerte */
  profileId?: string;
  calibrated?: boolean;
  dropouts?: number;
  limits?: Partial<Record<CheckKey, { value: number; source: "pilot" | "user" | "calibration" }>>;
};

function check(key: CheckKey, flags: boolean[]): CheckResult {
  const total = flags.length;
  if (!total) return { key, status: "notMeasured", inRange: 0, total: 0 };
  const inRange = flags.filter(Boolean).length;
  // „Ab Wiederholung X“: erste Abweichung, wenn danach überwiegend abgewichen wird (Ermüdung)
  const first = flags.findIndex((f) => !f);
  const fromRep =
    first >= 0 &&
    flags.slice(first).filter((f) => !f).length >=
      Math.ceil((flags.length - first) / 2)
      ? first + 1
      : undefined;
  return {
    key,
    status: inRange >= Math.ceil(total * 0.8) ? "ok" : "hint",
    inRange,
    total,
    fromRep,
  };
}

const avg = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export function summarizeSquat(
  history: SquatRep[],
  totalReps: number,
): SetSummary {
  const rated = history.filter((r) => r.rated);
  const checks: CheckResult[] = [
    check(
      "depth",
      rated.map((r) => !r.cues.includes("goDeeper")),
    ),
    check(
      "trunk",
      rated.map((r) => !r.cues.includes("chestUp")),
    ),
    check(
      "tempo",
      rated.map((r) => !r.cues.includes("slowDown")),
    ),
    { key: "kneeTrack", status: "notMeasured", inRange: 0, total: 0 },
  ];
  return finish(
    "squat",
    totalReps,
    rated.length,
    checks,
    rated.map((r) => r.minKnee),
    rated.map((r) => r.downMs),
  );
}

export function summarizePushup(
  history: PushupRep[],
  totalReps: number,
): SetSummary {
  const rated = history.filter((r) => r.rated);
  const checks: CheckResult[] = [
    check(
      "depth",
      rated.map((r) => !r.cues.includes("goDeeper")),
    ),
    check(
      "bodyLine",
      rated.map(
        (r) => !r.cues.includes("hipsSag") && !r.cues.includes("hipsHigh"),
      ),
    ),
    check(
      "tempo",
      rated.map((r) => !r.cues.includes("slowDown")),
    ),
  ];
  return finish(
    "pushup",
    totalReps,
    rated.length,
    checks,
    rated.map((r) => r.minElbow),
    rated.map((r) => r.downMs),
  );
}

/** Schulterdrücken: nur Messwerte, keine Prüfungen */
export function summarizePress(
  history: SpecRep[],
  totalReps: number,
  /** Zeit nach oben je Wiederholung aus der Live-Messung */
  upMs: number[] = history.map((r) => r.moveMs),
): SetSummary {
  const tops = history.map((r) => Math.round(r.extremes.lockout?.max ?? 0));
  return {
    kind: "press",
    reps: totalReps,
    rated: 0,
    checks: [],
    tip: "measureOnly",
    avgBottom: avg(tops),
    avgDownMs: avg(upMs),
    bottoms: tops,
  };
}

function finish(
  kind: VisionKind,
  reps: number,
  rated: number,
  checks: CheckResult[],
  bottoms: number[],
  downs: number[],
): SetSummary {
  const firstHint = checks.find((c) => c.status === "hint");
  return {
    kind,
    reps,
    rated,
    checks,
    tip: rated === 0 ? "noRating" : (firstHint?.key ?? "keepGoing"),
    avgBottom: avg(bottoms),
    avgDownMs: avg(downs),
    bottoms,
  };
}

/** Gespeicherte Auswertung eines Satzes: nur Zahlen, kein Bild, kein Video. */
export type VisionSetRecord = {
  id: string;
  date: string;
  exerciseId: string;
  summary: SetSummary;
  /** Endgültige Zahl nach der Korrektur durch die Person. summary.reps bleibt die Zählung der Kamera. */
  reps?: number;
};
