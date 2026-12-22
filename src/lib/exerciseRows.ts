/**
 * Übungen aus der Datenbank: Umwandlung und Zusammenführen. Reine Funktionen, testbar ohne Handy.
 */
import type { CatalogExercise, ExerciseStatus } from "./catalog";

export type ExerciseRow = {
  id: string;
  status: ExerciseStatus;
  parent_id: string | null;
  pattern: string;
  equipment: string[];
  primary_muscles: string[];
  secondary_muscles: string[];
  level: CatalogExercise["level"];
  goals: string[];
  locations: string[];
  timed: boolean;
  per_side: boolean;
  texts: CatalogExercise["texts"];
  media: CatalogExercise["media"];
  alternatives: string[];
  updated_at: string;
};

export const rowToExercise = (r: ExerciseRow): CatalogExercise => ({
  id: r.id,
  status: r.status,
  parentId: r.parent_id ?? undefined,
  pattern: r.pattern as CatalogExercise["pattern"],
  equipment: r.equipment as CatalogExercise["equipment"],
  primaryMuscles: r.primary_muscles,
  secondaryMuscles: r.secondary_muscles,
  level: r.level,
  goals: r.goals as CatalogExercise["goals"],
  locations: r.locations as CatalogExercise["locations"],
  timed: r.timed,
  perSide: r.per_side,
  texts: r.texts ?? {},
  media: r.media ?? {},
  alternatives: r.alternatives ?? [],
});

/** Für den ersten Import der eingebauten Übungen in die Datenbank */
export const exerciseToRow = (
  e: CatalogExercise,
): Omit<ExerciseRow, "updated_at"> => ({
  id: e.id,
  status: e.status,
  parent_id: e.parentId ?? null,
  pattern: e.pattern,
  equipment: e.equipment,
  primary_muscles: e.primaryMuscles,
  secondary_muscles: e.secondaryMuscles,
  level: e.level,
  goals: e.goals,
  locations: e.locations,
  timed: e.timed,
  per_side: e.perSide,
  texts: e.texts,
  media: e.media,
  alternatives: e.alternatives,
});

/** Eingebaute Liste + Datenbank-Stand zusammenführen */
export function mergeCatalog(
  builtin: CatalogExercise[],
  rows: ExerciseRow[],
): CatalogExercise[] {
  const byId = new Map(builtin.map((e) => [e.id, e]));
  for (const r of rows) {
    if (r.status === "freigegeben") byId.set(r.id, rowToExercise(r));
    // Entwürfe und Übungen in Prüfung ändern nichts, die eingebaute Fassung bleibt
    else if (r.status === "deaktiviert" || r.status === "veraltet")
      byId.delete(r.id);
  }
  return [...byId.values()];
}

/** Neue Zeilen in den Speicher übernehmen (gleiche id: neuere gewinnt) */
export function mergeRows(
  cached: ExerciseRow[],
  incoming: ExerciseRow[],
): ExerciseRow[] {
  const byId = new Map(cached.map((r) => [r.id, r]));
  for (const r of incoming) {
    const old = byId.get(r.id);
    if (!old || old.updated_at <= r.updated_at) byId.set(r.id, r);
  }
  return [...byId.values()];
}

export const latestUpdate = (rows: ExerciseRow[]) =>
  rows.reduce<string | null>(
    (m, r) => (!m || r.updated_at > m ? r.updated_at : m),
    null,
  );
