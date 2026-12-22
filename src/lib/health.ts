/**
 * Gesundheits-Check (Anamnese) vor dem Training.
 *
 * Wichtig: Das ist keine Diagnose und keine medizinische Bewertung. Die Angaben dienen nur dazu,
 * Übungen vorsichtiger auszuwählen und bei Warnzeichen auf eine ärztliche Abklärung hinzuweisen.
 * Gesundheitsdaten (Art. 9 DSGVO): nur mit eigener, ausdrücklicher Einwilligung, nur auf dem Handy gespeichert.
 */
import type { Exercise, Pattern } from './exercises';

export type BodyRegion = 'neck' | 'shoulder' | 'elbow_wrist' | 'back' | 'hip' | 'knee' | 'ankle_foot';
export const BODY_REGIONS: BodyRegion[] = ['neck', 'shoulder', 'elbow_wrist', 'back', 'hip', 'knee', 'ankle_foot'];

/** Was war an der Region? */
export type InjuryKind = 'fracture' | 'surgery' | 'injury' | 'pain';
export const INJURY_KINDS: InjuryKind[] = ['fracture', 'surgery', 'injury', 'pain'];

/** recent = in den letzten 12 Monaten oder noch Beschwerden; old = länger her und beschwerdefrei */
export type InjuryStatus = 'recent' | 'old';

export type Injury = { region: BodyRegion; kinds: InjuryKind[]; status: InjuryStatus };

/** Warnzeichen: Bei Ja immer ärztlich abklären, bevor es losgeht. */
export type RedFlag = 'doctorLimit' | 'chestPain' | 'dizziness';
export const RED_FLAGS: RedFlag[] = ['doctorLimit', 'chestPain', 'dizziness'];

/** Bekannte Umstände, bei denen wir vorsichtiger planen bzw. auf Abklärung hinweisen */
export type Condition = 'heartBloodPressure' | 'diabetes' | 'asthma' | 'osteoporosis' | 'pregnancy' | 'jointReplacement';
export const CONDITIONS: Condition[] = ['heartBloodPressure', 'diabetes', 'asthma', 'osteoporosis', 'pregnancy', 'jointReplacement'];

export type HealthCheck = {
  redFlags: RedFlag[];
  conditions: Condition[];
  injuries: Injury[];
  /**
   * Bei Warnzeichen: Die Person hat bestätigt, dass eine Ärztin oder ein Arzt das Training erlaubt hat (ISO-Zeit).
   * Fehlt die Angabe, gibt es keinen Plan. Das frühere „acknowledged“ („ich kläre das noch ab“) zählt nicht als Klärung.
   */
  clearedAt?: string;
  /** Ausdrückliche Einwilligung für Gesundheitsangaben (ISO-Zeit) */
  consentAt: string;
};

/** Belastung je Region: Muster und einzelne Übungen, die bei frischen Beschwerden weggelassen werden. */
const REGION_LOAD: Record<BodyRegion, { patterns: Pattern[]; ids: string[] }> = {
  neck: { patterns: [], ids: ['back_squat', 'neck_iso', 'ohp', 'mb_slam', 'burpee_iv', 'sprawl_iv'] },
  shoulder: {
    patterns: ['push_v', 'pull_v', 'combat'],
    ids: ['dips', 'bench', 'mb_slam', 'burpee_iv', 'sprawl_iv', 'mb_chest_throw', 'mb_rot_throw', 'back_squat'],
  },
  elbow_wrist: {
    patterns: ['arms', 'combat'],
    ids: ['pushup', 'pike_pushup', 'dips', 'bench', 'burpee_iv', 'sprawl_iv', 'mb_slam', 'mb_chest_throw', 'plank', 'side_plank'],
  },
  back: {
    patterns: ['power', 'conditioning'],
    ids: ['deadlift', 'back_squat', 'kb_swing', 'row_bb', 'ohp', 'russian_twist', 'mb_rot_throw', 'back_extension'],
  },
  hip: { patterns: ['power', 'speed', 'lunge'], ids: ['deadlift', 'back_squat', 'kb_swing'] },
  knee: { patterns: ['squat', 'power', 'speed', 'conditioning', 'lunge'], ids: ['leg_press', 'mob_lunge_rot', 'office_sit_stand', 'burpee_iv', 'sprawl_iv'] },
  ankle_foot: { patterns: ['power', 'speed', 'conditioning', 'calf'], ids: ['walking_lunge', 'split_squat', 'office_calf'] },
};

/** Muster, die bei Schwangerschaft, Osteoporose oder Gelenkersatz nicht automatisch geplant werden (Sprünge, Stöße). */
const IMPACT: Pattern[] = ['power', 'speed', 'conditioning', 'combat'];

export function hasRedFlag(h?: HealthCheck) {
  return !!h && h.redFlags.length > 0;
}

/** Warum gerade kein Plan erstellt wird. */
export type PlanBlock = 'redFlag' | 'pregnancy';

/**
 * Freigaberegel von Ramy (22.12.2026):
 * - Warnzeichen: kein Plan, bis die ärztliche Klärung bestätigt ist.
 * - Schwanger oder vor Kurzem entbunden: in Version 1 kein automatischer Plan.
 */
export function planBlock(h?: HealthCheck): PlanBlock | null {
  if (!h) return null;
  if (h.conditions.includes('pregnancy')) return 'pregnancy';
  if (hasRedFlag(h) && !h.clearedAt) return 'redFlag';
  return null;
}

/** Bei diesen Angaben empfehlen wir eine ärztliche Abklärung vor dem Start. */
export function suggestCheckup(h?: HealthCheck) {
  if (!h) return false;
  return (hasRedFlag(h) && !h.clearedAt) || h.conditions.some((c) => c === 'heartBloodPressure' || c === 'pregnancy' || c === 'jointReplacement');
}

/** Darf diese Übung automatisch geplant werden? Nur Vorsicht beim Auswählen, kein Verbot. */
export function allowedForHealth(ex: Exercise, h?: HealthCheck): boolean {
  if (!h) return true;
  // Auch nach ärztlicher Freigabe planen wir bei Warnzeichen nur schonend (ohne Sprünge, Sprints, Intervalle, schweres Heben)
  const impactSensitive = hasRedFlag(h) || h.conditions.some((c) => c === 'pregnancy' || c === 'osteoporosis' || c === 'jointReplacement');
  if (impactSensitive && (IMPACT.includes(ex.pattern) || ex.heavyLoad)) return false;
  for (const inj of h.injuries) {
    if (inj.status !== 'recent') continue;
    const load = REGION_LOAD[inj.region];
    if (load.patterns.includes(ex.pattern) || load.ids.includes(ex.id)) return false;
  }
  return true;
}

/** Regionen mit frischen Beschwerden, für Hinweise in der App */
export function recentRegions(h?: HealthCheck): BodyRegion[] {
  return h ? h.injuries.filter((i) => i.status === 'recent').map((i) => i.region) : [];
}
