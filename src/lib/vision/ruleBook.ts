/**
 * RABYFIT Vision: Wissensbasis der Bewertungsregeln.
 *
 * Jede Regel, die die Kamera-Analyse nutzt, steht hier mit Herkunft und Status.
 * Unterschieden wird ausdrücklich:
 * - "wissenschaftlich": durch Literatur belegte Erkenntnis (Quelle mit DOI/PMID)
 * - "technischer_pilotwert": Startwert für den Pilottest, NICHT validiert
 * - "individuelles_ziel": vom Nutzer gewählter oder aus der eigenen Kalibrierung übernommener Zielbereich
 *
 * Die genannten Quellen stützen die biomechanischen Grundüberlegungen. Sie validieren NICHT die konkreten
 * Kamera-Grenzwerte. Dafür sind eigene systematische Messungen und Praxistests nötig.
 * Fachliche Freigabe erfolgt ausschließlich durch Ramy (approvedBy/approvedAt bleiben bis dahin leer).
 */
export type Source = {
  id: string;
  title: string;
  year: number;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  url: string;
  /** Angaben, die noch gegen das Original geprüft werden müssen */
  check?: string;
};

export type RuleKind =
  | "wissenschaftlich"
  | "technischer_pilotwert"
  | "individuelles_ziel";
export type Evidence = "hoch" | "moderat" | "niedrig" | "keine";
export type Validation = "nicht_validiert" | "in_pruefung" | "validiert";

export type RuleEntry = {
  ruleId: string;
  variants: string[];
  parameter: string;
  formula: string;
  target: string;
  tolerance: string;
  kind: RuleKind;
  sources: string[];
  /** Evidenzqualität für die Grundüberlegung (nicht für den Kamera-Grenzwert) */
  evidence: Evidence;
  /** Was die Quelle stützt und was nicht */
  basis: string;
  validation: Validation;
  version: string;
  approvedBy: string | null;
  approvedAt: string | null;
};

export const SOURCES: Source[] = [
  {
    id: "S1",
    title:
      "A Biomechanical Review of the Squat Exercise: Implications for Clinical Practice. Int J Sports Phys Ther",
    year: 2024,
    pmid: "38576836",
    pmcid: "PMC10987311",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10987311/",
    check: "DOI noch eintragen",
  },
  {
    id: "S2",
    title:
      "How to squat? Effects of various stance widths, foot placement angles and level of experience on knee, hip and trunk motion and loading. BMC Sports Sci Med Rehabil",
    year: 2018,
    doi: "10.1186/s13102-018-0103-7",
    url: "https://link.springer.com/article/10.1186/s13102-018-0103-7",
  },
  {
    id: "S3",
    title: "Targeting the hip and knee extensors during the back squat",
    year: 2025,
    pmid: "40157154",
    url: "https://pubmed.ncbi.nlm.nih.gov/40157154/",
    check: "Vollständiger Titel, Autoren und DOI gegen PubMed prüfen",
  },
  {
    id: "S4",
    title:
      "Exercise type and elbow angle during push-up plus exercise. BMC Musculoskelet Disord",
    year: 2015,
    doi: "10.1186/s12891-015-0486-5",
    url: "https://link.springer.com/article/10.1186/s12891-015-0486-5",
  },
  {
    id: "S5",
    title:
      "BlazePose: On-device Real-time Body Pose tracking (Grundlage von MediaPipe Pose)",
    year: 2020,
    url: "https://arxiv.org/abs/2006.10204",
  },
];

const v1 = {
  validation: "nicht_validiert" as const,
  version: "0.2.0",
  approvedBy: null,
  approvedAt: null,
};

const SQUATS = [
  "squat_bodyweight",
  "squat_goblet",
  "squat_front",
  "squat_highbar",
  "squat_lowbar",
  "squat_box",
];
const PUSHUPS = ["pushup_standard", "pushup_incline", "pushup_knee"];

export const RULES: RuleEntry[] = [
  // ---------- Kniebeuge ----------
  {
    ruleId: "SQ-COUNT-01",
    variants: SQUATS,
    parameter: "Kniewinkel Hüfte–Knie–Knöchel (Seitenansicht)",
    formula: "arccos((KH·KA)/(|KH||KA|)), x vorher × Seitenverhältnis",
    target:
      "Zählen ab 60 % des persönlichen Bewegungsumfangs; ohne Kalibrierung ab < 120°. Beginn 15° unter Ausgangsposition, Ende ≤ 10° unter Ausgangsposition",
    tolerance: "Glättung τ = 90 ms; Ausfall > 400 ms verwirft die Wiederholung",
    kind: "technischer_pilotwert",
    sources: ["S1"],
    evidence: "moderat",
    basis:
      "Kniebeugung als Hauptbewegung der Kniebeuge ist belegt; Zählschwellen sind technische Pilotwerte",
    ...v1,
  },
  {
    ruleId: "SQ-COUNT-02",
    variants: SQUATS,
    parameter:
      "Hüfthöhe über dem Knöchel (senkrecht), nur wenn die Kamera nicht seitlich steht",
    formula:
      "Knöchel.y − Hüfte.y (Anteil der Bildhöhe), persönliche Ausgangshöhe = größter Wert im Stehen",
    target:
      "Zählen, wenn die Hüfte um 25 % der eigenen Ausgangshöhe sinkt; fertig bei ≤ 6 % darunter",
    tolerance: "nur Zählen, keine Bewertung",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis:
      "Senkrechte Abstände hängen kaum vom Blickwinkel ab; echtes Testvideo mit schräger Kamera: Kniewinkel-Zähler 0 von 6, Hüfthöhe siehe QS-Bericht",
    ...v1,
  },
  {
    ruleId: "SQ-DEPTH-01",
    variants: SQUATS,
    parameter: "Oberschenkel (Hüfte→Knie) zur Waagerechten am tiefsten Punkt",
    formula:
      "atan2(Knie.y − Hüfte.y, |Hüfte.x − Knie.x|), x × Seitenverhältnis",
    target:
      "Individuell einstellbar: +30°, +15° (Pilot), 0° (waagerecht), −10°, oder eigener Referenzwert",
    tolerance:
      "keine zusätzliche Toleranz; Anzeige „Zieltiefe nicht erreicht“, kein Fehlerurteil",
    kind: "individuelles_ziel",
    sources: ["S1", "S2", "S3"],
    evidence: "moderat",
    basis:
      "Literatur beschreibt den Einfluss der Tiefe auf Gelenkbelastung und Muskelbeteiligung; eine allgemeingültige „richtige“ Tiefe für alle gibt es nicht",
    ...v1,
  },
  {
    ruleId: "SQ-TRUNK-01",
    variants: SQUATS,
    parameter:
      "Oberkörperneigung Hüfte→Schulter zur Senkrechten, größter Wert je Wiederholung",
    formula: "atan2(|Schulter.x − Hüfte.x|, Hüfte.y − Schulter.y)",
    target:
      "Keine feste Obergrenze. Vergleich mit eigener Referenz (Kalibrierung, sonst 1. Wiederholung) je Variante",
    tolerance:
      "Abweichung ≥ 15° wird als „Bewegungsveränderung“ angezeigt, nicht als Fehler",
    kind: "technischer_pilotwert",
    sources: ["S1", "S2"],
    evidence: "moderat",
    basis:
      "Neigung hängt von Variante (Hantelposition), Standbreite und Körperproportionen ab; deshalb relativ statt absolut",
    ...v1,
  },
  {
    ruleId: "SQ-TEMPO-01",
    variants: SQUATS,
    parameter: "Dauer abwärts (Beginn bis Umkehrpunkt) und aufwärts",
    formula: "Zeitstempel der Kamerabilder",
    target: "nur Information, keine Bewertung",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis: "Tempo wird gemessen, aber nicht pauschal bewertet",
    ...v1,
  },
  // ---------- Liegestütz ----------
  {
    ruleId: "PU-COUNT-01",
    variants: PUSHUPS,
    parameter: "Ellbogenwinkel Schulter–Ellbogen–Handgelenk",
    formula: "arccos((ES·EH)/(|ES||EH|)), x × Seitenverhältnis",
    target:
      "Zählen ab 60 % des persönlichen Bewegungsumfangs; ohne Kalibrierung ab < 115°. Ende ≤ 15° unter Ausgangsposition",
    tolerance: "Glättung τ = 90 ms; Ausfall > 400 ms verwirft die Wiederholung",
    kind: "technischer_pilotwert",
    sources: ["S4"],
    evidence: "niedrig",
    basis:
      "Ellbogenwinkel als relevante Größe beim Liegestütz beschrieben; Schwellen sind Pilotwerte",
    ...v1,
  },
  {
    ruleId: "PU-DEPTH-01",
    variants: PUSHUPS,
    parameter: "kleinster Ellbogenwinkel je Wiederholung",
    formula: "wie PU-COUNT-01",
    target:
      "Individuell einstellbar: 110°, 95° (Pilot), 80°, oder eigener Referenzwert",
    tolerance: "keine",
    kind: "individuelles_ziel",
    sources: ["S4"],
    evidence: "niedrig",
    basis: "95° ist ausschließlich ein vorläufiger Pilotwert",
    ...v1,
  },
  {
    ruleId: "PU-LINE-01",
    variants: ["pushup_standard", "pushup_incline"],
    parameter:
      "Hüftabweichung von der Linie Schulter–Knöchel, relativ zur Linienlänge",
    formula:
      "Abstand(Hüfte, Linie S–K) / |S–K|; + = Hüfte tiefer, − = Hüfte höher",
    target: "|Abweichung| ≤ 0,09 (entspricht etwa 160° Körperlinie)",
    tolerance: "Pilotwert",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis:
      "Relativ zur Segmentlänge, damit unabhängig von Körpergröße und Abstand zur Kamera; 160° bzw. 0,09 nur Pilotwert",
    ...v1,
  },
  {
    ruleId: "PU-LINE-02",
    variants: ["pushup_knee"],
    parameter:
      "Hüftabweichung von der Linie Schulter–Knie, relativ zur Linienlänge",
    formula: "Abstand(Hüfte, Linie S–Knie) / |S–Knie|",
    target: "|Abweichung| ≤ 0,09",
    tolerance: "Pilotwert",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis: "Beim Knie-Liegestütz endet die Körperlinie am Knie",
    ...v1,
  },
  {
    ruleId: "PU-POS-01",
    variants: PUSHUPS,
    parameter: "Neigung Fußpunkt→Schulter zur Senkrechten",
    formula: "atan2(|dx|, dy)",
    target:
      "normal 55–110°, erhöht 25–100°, Knie 45–110°; sonst wird nicht gezählt",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis: "Verhindert Zählen in falscher Lage",
    ...v1,
  },
  // ---------- Technik und Erkennungsqualität ----------
  {
    ruleId: "T-ASPECT-01",
    variants: ["alle"],
    parameter: "Bildseitenverhältnis",
    formula: "x' = x × Breite/Höhe vor jeder Winkelberechnung",
    target: "–",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: ["S5"],
    evidence: "keine",
    basis: "MediaPipe liefert normierte Koordinaten je Achse",
    ...v1,
  },
  {
    ruleId: "Q-VIS-01",
    variants: ["alle"],
    parameter: "Sichtbarkeit je Punkt einer Messgröße",
    formula: "alle Punkte der Messgröße ≥ 0,6 und im Bild (Rand 0,02)",
    target: "sonst Messgröße unsicher: nicht zählen bzw. nicht bewerten",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: ["S5"],
    evidence: "keine",
    basis:
      "Erkennungssicherheit wird je Messgröße geprüft, nicht nur insgesamt",
    ...v1,
  },
  {
    ruleId: "Q-VIEW-01",
    variants: ["alle"],
    parameter: "Blickwinkel der Kamera",
    formula:
      "waagerechter Abstand linke/rechte Hüfte (× Seitenverhältnis) / Rumpflänge",
    target:
      "> 0,15 (etwa 20–25° aus der Seitenansicht gedreht): weiter zählen, aber keine Winkel-Bewertung",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis:
      "Simulation: bei 20° Drehung bis 5°, bei 40° bis 15° Winkelabweichung und falsche Hinweise nahe am Zielwert",
    ...v1,
  },
  {
    ruleId: "Q-DROP-01",
    variants: ["alle"],
    parameter: "Ausfall der Zähl-Messgröße in einer Wiederholung",
    formula: "Summe der Zeit ohne sichere Messung",
    target:
      "> 400 ms: Wiederholung wird verworfen und als Erkennungsausfall gezählt",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis:
      "Lieber nicht zählen als unsicher zählen; manuelle Korrektur bleibt möglich",
    ...v1,
  },
  {
    ruleId: "T-SMOOTH-01",
    variants: ["alle"],
    parameter: "Glättung der Messgrößen",
    formula:
      "neu = alt + (1 − e^(−Δt/τ)) × (Messung − alt), τ = 90 ms, echte Zeitstempel",
    target: "–",
    tolerance: "Lücke > 500 ms: neu beginnen",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis: "Unabhängig von der Bildrate des Handys",
    ...v1,
  },
  {
    ruleId: "T-SIDE-01",
    variants: ["alle"],
    parameter: "Körperseite",
    formula:
      "Seite mit höherer Sichtbarkeit; Wechsel nur bei Vorsprung > 0,6 über 15 Bilder und nicht in einer Wiederholung",
    target: "–",
    tolerance: "–",
    kind: "technischer_pilotwert",
    sources: [],
    evidence: "keine",
    basis: "Verhindert Sprünge der Messwerte während eines Satzes",
    ...v1,
  },
  {
    ruleId: "CAL-01",
    variants: ["alle"],
    parameter: "Kalibrierung",
    formula:
      "Ausgangsposition + 3 kontrollierte Referenzwiederholungen; Median von Start, Umkehrpunkt und Extremwerten",
    target: "Bewegungsumfang = |Start − Umkehrpunkt|",
    tolerance: "–",
    kind: "individuelles_ziel",
    sources: [],
    evidence: "keine",
    basis:
      "Referenzwiederholungen sind Bezugswerte, keine Bewertung als technisch korrekt",
    ...v1,
  },
];

// ---------- Vision 2: Entwürfe ----------
const draft = (
  ruleId: string,
  variant: string,
  parameter: string,
  target: string,
): RuleEntry => ({
  ruleId,
  variants: [variant],
  parameter,
  formula: "siehe Profil",
  target,
  tolerance: "Entwurf",
  kind: "technischer_pilotwert",
  sources: [],
  evidence: "keine",
  basis: "Vision 2: vorbereitet, nicht aktiv",
  ...v1,
});

RULES.push(
  draft("LU-COUNT-01", "lunge", "Kniewinkel vorderes Bein", "wie Kniebeuge"),
  draft(
    "LU-DEPTH-01",
    "lunge",
    "Oberschenkel vorderes Bein zur Waagerechten",
    "individuell",
  ),
  draft(
    "LU-TRUNK-01",
    "lunge",
    "Oberkörperneigung relativ zur Referenz",
    "Veränderung ≥ 15°",
  ),
  draft(
    "BS-COUNT-01",
    "bulgarian",
    "Kniewinkel vorderes Bein",
    "wie Kniebeuge",
  ),
  draft(
    "BS-DEPTH-01",
    "bulgarian",
    "Oberschenkel vorderes Bein zur Waagerechten",
    "individuell",
  ),
  draft(
    "BS-TRUNK-01",
    "bulgarian",
    "Oberkörperneigung relativ zur Referenz",
    "Veränderung ≥ 15°",
  ),
  draft(
    "DL-COUNT-01",
    "deadlift_conventional",
    "Hüftwinkel Schulter–Hüfte–Knie",
    "Zählen ab 60 % des Bewegungsumfangs, sonst < 130°",
  ),
  draft(
    "DL-LOCK-01",
    "deadlift_conventional",
    "Hüftwinkel oben",
    "≥ 165° oder eigener Referenzwert",
  ),
  draft(
    "DL-KNEE-01",
    "deadlift_conventional",
    "Kniewinkel relativ zur Referenz",
    "Veränderung ≥ 15°",
  ),
  draft("RDL-COUNT-01", "deadlift_romanian", "Hüftwinkel", "wie Kreuzheben"),
  draft(
    "RDL-LOCK-01",
    "deadlift_romanian",
    "Hüftwinkel oben",
    "≥ 165° oder eigener Referenzwert",
  ),
  draft(
    "RDL-KNEE-01",
    "deadlift_romanian",
    "Kniewinkel relativ zur Referenz",
    "Veränderung ≥ 15°",
  ),
  draft(
    "OHP-COUNT-01",
    "overhead_press",
    "Ellbogenwinkel (wird größer)",
    "Zählen ab 60 % des Bewegungsumfangs, sonst > 150°",
  ),
  draft(
    "OHP-LOCK-01",
    "overhead_press",
    "Ellbogenwinkel oben",
    "≥ 165° oder eigener Referenzwert",
  ),
  draft(
    "OHP-TRUNK-01",
    "overhead_press",
    "Oberkörperneigung relativ zur Referenz",
    "Veränderung ≥ 10°",
  ),
);

export const ruleById = (id: string) => RULES.find((r) => r.ruleId === id);
