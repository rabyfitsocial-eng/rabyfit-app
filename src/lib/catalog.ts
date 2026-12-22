/**
 * Übungskatalog im Aufbau der späteren Datenbank (siehe Konzept „Körperkarte und Übungsfilter“).
 * Heute wird er aus exercises.ts erzeugt. Später kommt er aus Supabase und wird auf dem Handy gespeichert;
 * Bildschirme und Filter bleiben dabei gleich.
 *
 * VORLÄUFIG: Level, Ziele und Orte werden hier per Regel aus Bewegungsmuster und Geräten abgeleitet,
 * bis die geprüften Inhalte aus der Datenbank kommen. Der erste Muskel gilt als Hauptmuskel.
 */
import {
  EXERCISES,
  type Equipment,
  type Exercise,
  type Pattern,
} from "./exercises";
import { LEGACY_MUSCLE_MAP } from "./muscles";
import type { Lang } from "./types";

export type CatalogLevel = "beginner" | "intermediate" | "advanced";
export type CatalogGoal =
  | "strength"
  | "muscle"
  | "fatloss"
  | "fitness"
  | "athletic"
  | "mobility"
  | "recovery";
export type CatalogLocation = "gym" | "home" | "outdoor" | "office";
export type ExerciseStatus =
  | "entwurf"
  | "in_pruefung"
  | "freigegeben"
  | "deaktiviert"
  | "veraltet";
export type View3 = "front" | "side" | "back";

export type ExerciseText = {
  name: string;
  synonyms: string[];
  /** Ausführungshinweise. Leer, bis fachlich geprüft und freigegeben. */
  cues: string[];
  /** Typische Fehler. Leer, bis fachlich geprüft und freigegeben. */
  mistakes: string[];
};

export type CatalogExercise = {
  id: string;
  status: ExerciseStatus;
  parentId?: string;
  pattern: Pattern;
  equipment: Equipment[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  level: CatalogLevel;
  goals: CatalogGoal[];
  locations: CatalogLocation[];
  timed: boolean;
  perSide: boolean;
  texts: Partial<Record<Lang, ExerciseText>>;
  /** Pfade im Speicher je Ansicht. Leer, bis MO/NIA-Animationen da sind. */
  media: Partial<Record<View3, string>>;
  alternatives: string[];
};

const STRENGTH: Pattern[] = [
  "squat",
  "hinge",
  "push_h",
  "push_v",
  "pull_h",
  "pull_v",
  "lunge",
  "calf",
  "arms",
];

function levelFor(e: Exercise): CatalogLevel {
  if (
    ["power", "speed", "combat"].includes(e.pattern) ||
    e.heavyLoad ||
    e.needs.includes("barbell") ||
    e.id === "pullup"
  )
    return "advanced";
  if (["mobility", "office"].includes(e.pattern) || e.needs.length === 0)
    return "beginner";
  return "intermediate";
}

function goalsFor(e: Exercise): CatalogGoal[] {
  if (e.pattern === "mobility") return ["mobility", "recovery"];
  if (e.pattern === "office") return ["mobility", "recovery", "fitness"];
  if (["power", "speed", "combat"].includes(e.pattern)) return ["athletic"];
  if (e.pattern === "conditioning") return ["fatloss", "fitness", "athletic"];
  if (e.pattern === "core") return ["fitness", "strength"];
  if (STRENGTH.includes(e.pattern)) return ["strength", "muscle", "fitness"];
  return ["fitness"];
}

function locationsFor(e: Exercise): CatalogLocation[] {
  if (e.pattern === "office") return ["office", "home"];
  if (e.needs.length === 0) return ["home", "outdoor", "gym"];
  const home = e.needs.some((n) =>
    ["dumbbells", "kettlebell", "bands", "pullupbar", "medball"].includes(n),
  );
  return home ? ["home", "gym"] : ["gym"];
}

function muscles(list: string[]) {
  return [...new Set(list.flatMap((m) => LEGACY_MUSCLE_MAP[m] ?? []))];
}

function fromLegacy(e: Exercise): CatalogExercise {
  const primary = muscles(e.muscles.slice(0, 1));
  const secondary = muscles(e.muscles.slice(1)).filter(
    (m) => !primary.includes(m),
  );
  return {
    id: e.id,
    // Noch von keinem Trainer abgenommen. Ramy setzt Übungen einzeln auf „freigegeben“.
    status: "in_pruefung",
    pattern: e.pattern,
    equipment: e.needs,
    primaryMuscles: primary,
    secondaryMuscles: secondary,
    level: levelFor(e),
    goals: goalsFor(e),
    locations: locationsFor(e),
    timed: !!e.timed,
    perSide: !!e.perSide,
    texts: {
      de: { name: e.name.de, synonyms: [], cues: [], mistakes: [] },
      en: { name: e.name.en, synonyms: [], cues: [], mistakes: [] },
    },
    media: {},
    alternatives: [],
  };
}

function withAlternatives(list: CatalogExercise[]): CatalogExercise[] {
  return list.map((e) => ({
    ...e,
    alternatives: list
      .filter(
        (o) =>
          o.id !== e.id &&
          o.pattern === e.pattern &&
          o.primaryMuscles.some((m) => e.primaryMuscles.includes(m)),
      )
      .slice(0, 4)
      .map((o) => o.id),
  }));
}

/** Eingebaute Übungen: sichtbar, wenn sie freigegeben oder (klar gekennzeichnet) noch in Prüfung sind. */
export const CATALOG: CatalogExercise[] = withAlternatives(
  EXERCISES.map(fromLegacy),
).filter((e) => e.status === "freigegeben" || e.status === "in_pruefung");

export const catalogById = (id: string) => CATALOG.find((e) => e.id === id);

export const exerciseName = (e: CatalogExercise, lang: Lang) =>
  e.texts[lang]?.name ?? e.texts.de?.name ?? e.id;

export type ExerciseFilter = {
  query?: string;
  muscles?: string[];
  goals?: CatalogGoal[];
  equipment?: (Equipment | "none")[];
  levels?: CatalogLevel[];
  locations?: CatalogLocation[];
};

/** Normalisiert für die Suche: klein, ohne Akzente, ß = ss */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss");

/**
 * Filtert lokal auf dem Handy. Innerhalb eines Filters gilt „oder“, zwischen Filtern „und“.
 * Muskel trifft Haupt- und Hilfsmuskeln.
 */
/** Suchtext je Übung wird einmal berechnet und gemerkt (schnell auch bei Tausenden Übungen) */
const haystacks = new WeakMap<CatalogExercise, string>();
function haystack(e: CatalogExercise) {
  let h = haystacks.get(e);
  if (h === undefined) {
    h = Object.values(e.texts)
      .flatMap((t) => [t?.name ?? "", ...(t?.synonyms ?? [])])
      .map(norm)
      .join(" ");
    haystacks.set(e, h);
  }
  return h;
}

export function filterExercises(
  list: CatalogExercise[],
  f: ExerciseFilter,
  _lang: Lang,
): CatalogExercise[] {
  const words = f.query
    ? norm(f.query.trim()).split(/\s+/).filter(Boolean)
    : [];
  return list.filter((e) => {
    if (words.length) {
      const hay = haystack(e);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    if (
      f.muscles?.length &&
      !f.muscles.some(
        (m) => e.primaryMuscles.includes(m) || e.secondaryMuscles.includes(m),
      )
    )
      return false;
    if (f.goals?.length && !f.goals.some((g) => e.goals.includes(g)))
      return false;
    if (f.levels?.length && !f.levels.includes(e.level)) return false;
    if (
      f.locations?.length &&
      !f.locations.some((l) => e.locations.includes(l))
    )
      return false;
    if (f.equipment?.length) {
      const noneOk = f.equipment.includes("none") && e.equipment.length === 0;
      const eqOk = e.equipment.some((q2) =>
        (f.equipment as string[]).includes(q2),
      );
      if (!noneOk && !eqOk) return false;
    }
    return true;
  });
}

/** Sortierung: Hauptmuskel-Treffer zuerst, dann alphabetisch */
export function sortExercises(
  list: CatalogExercise[],
  lang: Lang,
  muscles?: string[],
) {
  return [...list].sort((a, b) => {
    if (muscles?.length) {
      const pa = a.primaryMuscles.some((m) => muscles.includes(m)) ? 0 : 1;
      const pb = b.primaryMuscles.some((m) => muscles.includes(m)) ? 0 : 1;
      if (pa !== pb) return pa - pb;
    }
    return exerciseName(a, lang).localeCompare(exerciseName(b, lang), lang);
  });
}
