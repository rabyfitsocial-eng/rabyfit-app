/**
 * Geprüfte Programmbausteine. Die KI erzeugt Pläne nicht frei, sondern
 * wählt und kombiniert aus diesen Übungen (siehe Konzept, Abschnitt Funktionsumfang).
 * Später kommen die Übungen aus der Datenbank (Supabase), mit Video und Muskelkarte.
 */
export type Equipment =
  | 'bodyweight'
  | 'dumbbells'
  | 'barbell'
  | 'machines'
  | 'kettlebell'
  | 'bands'
  | 'pullupbar'
  | 'medball';

export type Pattern =
  | 'squat'
  | 'hinge'
  | 'push_h'
  | 'push_v'
  | 'pull_h'
  | 'pull_v'
  | 'lunge'
  | 'core'
  | 'arms'
  | 'power'
  | 'speed'
  | 'conditioning'
  | 'combat';

export type Exercise = {
  id: string;
  name: { de: string; en: string };
  pattern: Pattern;
  /** Mindestens eines davon wird gebraucht. Leer = ohne Equipment möglich. */
  needs: Equipment[];
  muscles: string[];
  /** Zeitbasiert (Sekunden) statt Wiederholungen */
  timed?: boolean;
  sport?: 'football' | 'combat';
};

export const EXERCISES: Exercise[] = [
  // Beine / Kniebeuge
  { id: 'back_squat', name: { de: 'Kniebeuge (Langhantel)', en: 'Back squat' }, pattern: 'squat', needs: ['barbell'], muscles: ['quads', 'glutes'] },
  { id: 'goblet_squat', name: { de: 'Goblet Squat', en: 'Goblet squat' }, pattern: 'squat', needs: ['dumbbells', 'kettlebell'], muscles: ['quads', 'glutes'] },
  { id: 'leg_press', name: { de: 'Beinpresse', en: 'Leg press' }, pattern: 'squat', needs: ['machines'], muscles: ['quads', 'glutes'] },
  { id: 'bw_squat', name: { de: 'Kniebeuge (Körpergewicht)', en: 'Bodyweight squat' }, pattern: 'squat', needs: [], muscles: ['quads', 'glutes'] },
  // Hüfte
  { id: 'deadlift', name: { de: 'Kreuzheben', en: 'Deadlift' }, pattern: 'hinge', needs: ['barbell'], muscles: ['hamstrings', 'glutes', 'back'] },
  { id: 'rdl_db', name: { de: 'Rumänisches Kreuzheben (KH)', en: 'Dumbbell RDL' }, pattern: 'hinge', needs: ['dumbbells'], muscles: ['hamstrings', 'glutes'] },
  { id: 'kb_swing', name: { de: 'Kettlebell Swing', en: 'Kettlebell swing' }, pattern: 'hinge', needs: ['kettlebell'], muscles: ['glutes', 'hamstrings'] },
  { id: 'glute_bridge', name: { de: 'Hip Thrust / Glute Bridge', en: 'Glute bridge' }, pattern: 'hinge', needs: [], muscles: ['glutes'] },
  // Ausfallschritt
  { id: 'split_squat', name: { de: 'Bulgarian Split Squat', en: 'Bulgarian split squat' }, pattern: 'lunge', needs: [], muscles: ['quads', 'glutes'] },
  { id: 'walking_lunge', name: { de: 'Ausfallschritte gehend', en: 'Walking lunge' }, pattern: 'lunge', needs: [], muscles: ['quads', 'glutes'] },
  // Drücken
  { id: 'bench', name: { de: 'Bankdrücken', en: 'Bench press' }, pattern: 'push_h', needs: ['barbell'], muscles: ['chest', 'triceps'] },
  { id: 'db_bench', name: { de: 'Kurzhantel-Bankdrücken', en: 'Dumbbell bench press' }, pattern: 'push_h', needs: ['dumbbells'], muscles: ['chest', 'triceps'] },
  { id: 'pushup', name: { de: 'Liegestütze', en: 'Push-up' }, pattern: 'push_h', needs: [], muscles: ['chest', 'triceps'] },
  { id: 'ohp', name: { de: 'Schulterdrücken (Langhantel)', en: 'Overhead press' }, pattern: 'push_v', needs: ['barbell'], muscles: ['shoulders', 'triceps'] },
  { id: 'db_ohp', name: { de: 'Schulterdrücken (KH)', en: 'Dumbbell shoulder press' }, pattern: 'push_v', needs: ['dumbbells', 'kettlebell'], muscles: ['shoulders'] },
  { id: 'pike_pushup', name: { de: 'Pike Push-up', en: 'Pike push-up' }, pattern: 'push_v', needs: [], muscles: ['shoulders'] },
  // Ziehen
  { id: 'row_bb', name: { de: 'Langhantelrudern', en: 'Barbell row' }, pattern: 'pull_h', needs: ['barbell'], muscles: ['back', 'biceps'] },
  { id: 'row_db', name: { de: 'Einarmiges Kurzhantelrudern', en: 'One-arm dumbbell row' }, pattern: 'pull_h', needs: ['dumbbells', 'kettlebell'], muscles: ['back', 'biceps'] },
  { id: 'cable_row', name: { de: 'Rudern am Kabelzug', en: 'Seated cable row' }, pattern: 'pull_h', needs: ['machines'], muscles: ['back'] },
  { id: 'band_row', name: { de: 'Rudern mit Band', en: 'Band row' }, pattern: 'pull_h', needs: ['bands'], muscles: ['back'] },
  { id: 'pullup', name: { de: 'Klimmzüge', en: 'Pull-up' }, pattern: 'pull_v', needs: ['pullupbar'], muscles: ['lats', 'biceps'] },
  { id: 'lat_pulldown', name: { de: 'Latziehen', en: 'Lat pulldown' }, pattern: 'pull_v', needs: ['machines'], muscles: ['lats'] },
  // Rumpf & Arme
  { id: 'plank', name: { de: 'Unterarmstütz', en: 'Plank' }, pattern: 'core', needs: [], muscles: ['core'], timed: true },
  { id: 'dead_bug', name: { de: 'Dead Bug', en: 'Dead bug' }, pattern: 'core', needs: [], muscles: ['core'] },
  { id: 'pallof', name: { de: 'Pallof Press', en: 'Pallof press' }, pattern: 'core', needs: ['bands', 'machines'], muscles: ['core'] },
  { id: 'curl', name: { de: 'Bizepscurls', en: 'Biceps curl' }, pattern: 'arms', needs: ['dumbbells', 'bands'], muscles: ['biceps'] },
  { id: 'dips', name: { de: 'Dips / Trizepsdrücken', en: 'Dips' }, pattern: 'arms', needs: [], muscles: ['triceps'] },
  // Athletik allgemein
  { id: 'broad_jump', name: { de: 'Standweitsprung', en: 'Broad jump' }, pattern: 'power', needs: [], muscles: ['legs'] },
  { id: 'box_jump', name: { de: 'Sprünge auf Erhöhung', en: 'Box jump' }, pattern: 'power', needs: [], muscles: ['legs'] },
  { id: 'mb_slam', name: { de: 'Medizinball-Slam', en: 'Med ball slam' }, pattern: 'power', needs: ['medball'], muscles: ['full'] },
  { id: 'burpee_iv', name: { de: 'Burpee-Intervalle', en: 'Burpee intervals' }, pattern: 'conditioning', needs: [], muscles: ['full'], timed: true },
  // American Football
  { id: 'sprint_10', name: { de: '10-Yard-Sprints', en: '10-yard sprints' }, pattern: 'speed', needs: [], muscles: ['legs'], sport: 'football' },
  { id: 'pro_agility', name: { de: 'Pro-Agility-Drill (5-10-5)', en: 'Pro agility (5-10-5)' }, pattern: 'speed', needs: [], muscles: ['legs'], sport: 'football' },
  { id: 'three_point_start', name: { de: 'Starts aus dem Three-Point-Stance', en: 'Three-point stance starts' }, pattern: 'speed', needs: [], muscles: ['legs'], sport: 'football' },
  { id: 'mb_chest_throw', name: { de: 'Medizinball-Brustwurf', en: 'Med ball chest pass' }, pattern: 'power', needs: ['medball'], muscles: ['chest', 'full'], sport: 'football' },
  { id: 'neck_iso', name: { de: 'Nacken-Isometrie', en: 'Neck isometrics' }, pattern: 'core', needs: [], muscles: ['neck'], timed: true, sport: 'football' },
  // Kampfsport
  { id: 'shadow_rounds', name: { de: 'Schattenboxen-Runden', en: 'Shadow boxing rounds' }, pattern: 'combat', needs: [], muscles: ['full'], timed: true, sport: 'combat' },
  { id: 'mb_rot_throw', name: { de: 'Medizinball-Rotationswurf', en: 'Med ball rotational throw' }, pattern: 'power', needs: ['medball'], muscles: ['core', 'full'], sport: 'combat' },
  { id: 'sprawl_iv', name: { de: 'Sprawl-Intervalle', en: 'Sprawl intervals' }, pattern: 'conditioning', needs: [], muscles: ['full'], timed: true, sport: 'combat' },
  { id: 'russian_twist', name: { de: 'Russian Twist', en: 'Russian twist' }, pattern: 'core', needs: [], muscles: ['core'], sport: 'combat' },
  { id: 'neck_bridge', name: { de: 'Nackenstärkung (isometrisch)', en: 'Neck strengthening (isometric)' }, pattern: 'core', needs: [], muscles: ['neck'], timed: true, sport: 'combat' },
];

export const exerciseById = (id: string) => EXERCISES.find((e) => e.id === id);
