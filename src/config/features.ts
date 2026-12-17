/**
 * Schalter für Funktionen, die es im Code schon gibt, die aber nicht zu Version 1 gehören.
 * true = sichtbar in der App. Der Code bleibt erhalten, damit wir ihn später wieder einschalten können.
 */
export const FEATURES = {
  /** KI-Coach (später) */
  coach: false,
  /** Ernährung, Wasser, Gewicht eintragen (später) */
  nutrition: false,
  /** Plus-Knopf in der Tab-Leiste: Gewicht/Wasser/Scanner (später) */
  quickAdd: false,
} as const;
