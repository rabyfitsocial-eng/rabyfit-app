/**
 * Bewertung, getrennt vom Zählen.
 *
 * - Ziel erreicht / nicht erreicht: Vergleich mit dem Zielbereich (eigene Einstellung oder Pilotwert).
 * - Bewegungsveränderung: Abweichung von der eigenen Referenz. Das ist KEIN Fehler, nur eine Beobachtung.
 * - Tempo: nur Information, keine Bewertung.
 * - Referenzwiederholungen (Kalibrierung) werden nie bewertet und nie als „korrekt“ eingestuft.
 * - Es werden keine Aussagen über Ermüdung, Verletzungsgefahr oder Gesundheit abgeleitet.
 */
import type { Calibration, RepRecord } from "./engine";
import type { ChangeCheck, MetricKey, Profile, Target } from "./profiles";

/** Eigene Zielwerte je Profil und Ziel (key → Wert). "cal" = aus der Kalibrierung übernehmen. */
export type UserTargets = Record<string, number | "cal">;

export type TargetResult = {
  key: string;
  ruleId: string;
  status: "inTarget" | "outsideTarget" | "notMeasured";
  value?: number;
  limit: number;
  /** Herkunft des Grenzwerts */
  source: "pilot" | "user" | "calibration";
};

export type ChangeResult = {
  key: string;
  ruleId: string;
  status: "similar" | "changed" | "notMeasured";
  delta?: number;
  /** Bezug: Kalibrierung oder (ohne Kalibrierung) die erste bewertbare Wiederholung des Satzes */
  basis: "calibration" | "firstRep";
};

export type RepEvaluation = {
  index: number;
  reference: boolean;
  targets: TargetResult[];
  changes: ChangeResult[];
  downMs: number;
  upMs: number;
};

const valueOf = (
  rep: RepRecord,
  metric: MetricKey,
  use: "min" | "max" | "maxAbs",
) => {
  if (rep.unreliable.includes(metric)) return undefined;
  const e = rep.extremes[metric];
  return e ? e[use] : undefined;
};

export function resolveLimit(
  t: Target,
  user: UserTargets | undefined,
  cal: Calibration | null | undefined,
): { limit: number; source: TargetResult["source"] } {
  const u = user?.[t.key];
  if (u === "cal" && t.fromCalibration && cal?.reference[t.metric]) {
    const r = cal.reference[t.metric]!;
    // Ziel aus der Kalibrierung: der eigene Referenzwert (beim Tiefenziel der tiefste, beim Strecken der höchste)
    return { limit: t.op === "atMost" ? r.min : r.max, source: "calibration" };
  }
  if (typeof u === "number") return { limit: u, source: "user" };
  return { limit: t.pilot, source: "pilot" };
}

export function evaluateRep(
  p: Profile,
  rep: RepRecord,
  cal: Calibration | null | undefined,
  user: UserTargets | undefined,
  firstRep: RepRecord | undefined,
): RepEvaluation {
  const base = {
    index: rep.index,
    reference: rep.reference,
    downMs: rep.downMs,
    upMs: rep.upMs,
  };
  if (rep.reference) return { ...base, targets: [], changes: [] };
  // Mit Ersatz-Zähler (schräge Kamera) gezählt: Winkel unzuverlässig, keine Bewertung
  if (rep.counter === "fallback")
    return {
      ...base,
      targets: p.targets.map((t) => ({
        key: t.key,
        ruleId: t.ruleId,
        status: "notMeasured" as const,
        ...resolveLimit(t, user, cal),
      })),
      changes: p.changes.map((c) => ({
        key: c.key,
        ruleId: c.ruleId,
        status: "notMeasured" as const,
        basis: cal ? ("calibration" as const) : ("firstRep" as const),
      })),
    };
  const targets = p.targets.map((t): TargetResult => {
    const { limit, source } = resolveLimit(t, user, cal);
    const value = valueOf(rep, t.metric, t.use);
    if (value === undefined)
      return {
        key: t.key,
        ruleId: t.ruleId,
        status: "notMeasured",
        limit,
        source,
      };
    const ok = t.op === "atMost" ? value <= limit : value >= limit;
    return {
      key: t.key,
      ruleId: t.ruleId,
      status: ok ? "inTarget" : "outsideTarget",
      value: round(value, t.metric),
      limit,
      source,
    };
  });
  const changes = p.changes.map((c) => changeOf(c, rep, cal, firstRep));
  return { ...base, targets, changes };
}

function changeOf(
  c: ChangeCheck,
  rep: RepRecord,
  cal: Calibration | null | undefined,
  firstRep: RepRecord | undefined,
): ChangeResult {
  const value = valueOf(rep, c.metric, c.use);
  const calRef = cal?.reference[c.metric]?.[c.use];
  const firstRef =
    firstRep && firstRep !== rep
      ? valueOf(firstRep, c.metric, c.use)
      : undefined;
  const ref = calRef ?? firstRef;
  const basis = calRef !== undefined ? "calibration" : "firstRep";
  if (value === undefined || ref === undefined)
    return { key: c.key, ruleId: c.ruleId, status: "notMeasured", basis };
  const delta = Math.round(value - ref);
  return {
    key: c.key,
    ruleId: c.ruleId,
    status: Math.abs(delta) >= c.threshold ? "changed" : "similar",
    delta,
    basis,
  };
}

const round = (v: number, m: MetricKey) =>
  m === "hipOffset" ? Math.round(v * 1000) / 1000 : Math.round(v);

/** Alle Wiederholungen eines Satzes bewerten. Ohne Kalibrierung ist die erste bewertbare Wiederholung der Bezug. */
export function evaluateSet(
  p: Profile,
  history: RepRecord[],
  cal: Calibration | null | undefined,
  user: UserTargets | undefined,
): RepEvaluation[] {
  const first = history.find(
    (r) => !r.reference && r.counter === "primary" && r.unreliable.length === 0,
  );
  return history.map((r) => evaluateRep(p, r, cal, user, first));
}

export type CheckSummary = {
  key: string;
  ruleId: string;
  kind: "target" | "change";
  /** Ziel: Wiederholungen im Zielbereich. Veränderung: Wiederholungen ähnlich wie die Referenz. */
  ok: number;
  measured: number;
  limit?: number;
  source?: TargetResult["source"];
  /** Erste Wiederholung mit Abweichung (rein beschreibend) */
  firstOff?: number;
};

export type VisionSummary = {
  profileId: string;
  /** gezählte Wiederholungen (inkl. Referenz) */
  reps: number;
  referenceReps: number;
  /** verworfene Wiederholungen wegen Erkennungsausfall */
  dropouts: number;
  calibrated: boolean;
  checks: CheckSummary[];
  /** Tempo nur als Information (ms) */
  avgDownMs: number | null;
  avgUpMs: number | null;
  /** Umkehrpunkt je Wiederholung (Grad), für das Balkendiagramm */
  turns: number[];
};

export function summarize(
  p: Profile,
  history: RepRecord[],
  dropouts: number,
  cal: Calibration | null | undefined,
  user: UserTargets | undefined,
): VisionSummary {
  const evals = evaluateSet(p, history, cal, user).filter((e) => !e.reference);
  const checks: CheckSummary[] = [];
  for (const t of p.targets) {
    const rs = evals
      .map((e) => e.targets.find((x) => x.key === t.key)!)
      .filter((x) => x.status !== "notMeasured");
    const off = evals.find(
      (e) => e.targets.find((x) => x.key === t.key)?.status === "outsideTarget",
    );
    checks.push({
      key: t.key,
      ruleId: t.ruleId,
      kind: "target",
      ok: rs.filter((x) => x.status === "inTarget").length,
      measured: rs.length,
      limit: rs[0]?.limit ?? resolveLimit(t, user, cal).limit,
      source: rs[0]?.source ?? resolveLimit(t, user, cal).source,
      firstOff: off?.index,
    });
  }
  for (const c of p.changes) {
    const rs = evals
      .map((e) => e.changes.find((x) => x.key === c.key)!)
      .filter((x) => x.status !== "notMeasured");
    const off = evals.find(
      (e) => e.changes.find((x) => x.key === c.key)?.status === "changed",
    );
    checks.push({
      key: c.key,
      ruleId: c.ruleId,
      kind: "change",
      ok: rs.filter((x) => x.status === "similar").length,
      measured: rs.length,
      firstOff: off?.index,
    });
  }
  const avg = (xs: number[]) =>
    xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  const counted = history.filter((r) => !r.reference);
  return {
    profileId: p.id,
    reps: history.length,
    referenceReps: history.length - counted.length,
    dropouts,
    calibrated: !!cal,
    checks,
    avgDownMs: avg(counted.map((r) => r.downMs)),
    avgUpMs: avg(counted.map((r) => r.upMs)),
    turns: counted.filter((r) => r.counter === "primary").map((r) => r.turn),
  };
}

/** Live-Hinweis nach einer Wiederholung: höchstens einer, Ziel vor Veränderung. null = nichts sagen. */
export function liveCue(
  p: Profile,
  ev: RepEvaluation | undefined,
): string | null {
  if (!ev || ev.reference) return null;
  const off = ev.targets.find((x) => x.status === "outsideTarget");
  if (off) return p.targets.find((t) => t.key === off.key)?.cue ?? null;
  const ch = ev.changes.find((x) => x.status === "changed");
  if (ch) return p.changes.find((c) => c.key === ch.key)?.cue ?? null;
  return null;
}
