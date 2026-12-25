/**
 * Schalter für Funktionen, die es im Code schon gibt, die aber nicht zu Version 1 gehören.
 * true = sichtbar in der App. Der Code bleibt erhalten, damit wir ihn später wieder einschalten können.
 */
export const FEATURES = {
  /** KI-Coach (später) */
  coach: false,
  /** Ernährung: Kalorienzähler, Barcode, Wasser */
  nutrition: true,
  /** Essen fotografieren. Ohne Supabase zeigt die Seite nur ein gekennzeichnetes Beispiel. */
  mealPhoto: true,
  /** Plus-Knopf in der Tab-Leiste: Gewicht/Wasser/Scanner (später) */
  quickAdd: false,
} as const;
