/**
 * Übungsbibliothek aus der Datenbank, mit Speicher auf dem Handy.
 *
 * - Ohne Verbindung oder ohne Supabase gelten die eingebauten Übungen (CATALOG).
 * - Mit Verbindung werden nur Änderungen seit dem letzten Abgleich geladen (updated_at), in Seiten zu 1000.
 * - Freigegebene Übungen aus der Datenbank ersetzen bzw. ergänzen die eingebauten.
 *   Deaktivierte oder veraltete werden vom Handy entfernt.
 * So bleibt die App bei Tausenden Übungen schnell: gesucht und gefiltert wird lokal.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { CATALOG, type CatalogExercise } from "./catalog";
import {
  latestUpdate,
  mergeCatalog,
  mergeRows,
  type ExerciseRow,
} from "./exerciseRows";

export {
  exerciseToRow,
  mergeCatalog,
  rowToExercise,
  type ExerciseRow,
} from "./exerciseRows";

// ---------- Speicher im Arbeitsspeicher, für alle Bildschirme ----------
const KEY = "rabyfit.exercises.v1";
let rowsCache: ExerciseRow[] = [];
let current: CatalogExercise[] = CATALOG;
const listeners = new Set<() => void>();

function publish(rows: ExerciseRow[]) {
  rowsCache = rows;
  current = mergeCatalog(CATALOG, rows);
  listeners.forEach((l) => l());
}

export const getCatalog = () => current;
export const getExercise = (id: string) => current.find((e) => e.id === id);

export function useCatalog() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getCatalog,
    getCatalog,
  );
}

export async function loadCachedCatalog() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) publish(JSON.parse(raw) as ExerciseRow[]);
  } catch {
    // Speicher defekt: eingebaute Übungen bleiben
  }
}

/** Lädt nur Änderungen seit dem letzten Abgleich. Fehler sind still: die App läuft mit dem letzten Stand weiter. */
export async function refreshCatalog(sb: SupabaseClient, pageSize = 1000) {
  try {
    let since = latestUpdate(rowsCache);
    let rows = rowsCache;
    for (let page = 0; page < 50; page++) {
      let q = sb
        .from("exercises")
        .select("*")
        .order("updated_at", { ascending: true })
        .limit(pageSize);
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q;
      if (error || !data?.length) break;
      rows = mergeRows(rows, data as ExerciseRow[]);
      since = latestUpdate(rows);
      if (data.length < pageSize) break;
    }
    if (rows !== rowsCache) {
      publish(rows);
      await AsyncStorage.setItem(KEY, JSON.stringify(rows));
    }
  } catch {
    // offline: letzter Stand bleibt
  }
}
