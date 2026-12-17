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
  | 'calf'
  | 'core'
  | 'arms'
  | 'power'
  | 'speed'
  | 'conditioning'
  | 'combat'
  | 'mobility'
  | 'office';

export type Exercise = {
  id: string;
  name: { de: string; en: string };
  pattern: Pattern;
  /** Mindestens eines davon wird gebraucht. Leer = ohne Equipment möglich. */
  needs: Equipment[];
  muscles: string[];
  /** Zeitbasiert (Sekunden) statt Wiederholungen */
  timed?: boolean;
  /** Pro Seite (z. B. einbeinig, Dehnung je Seite) */
  perSide?: boolean;
  /** Nur in Athletik-Einheiten dieser Sportart */
  sport?: 'football' | 'combat';
  /** Wird bei Alltag "Körperlich schwer" nicht gewählt */
  heavyLoad?: boolean;
  /** Nicht automatisch an Krafttagen wählen (nur gezielt über Regeln) */
  manualOnly?: boolean;
};

/** Beinübungen: für die Regeln "Viel auf den Beinen" und Vereinstraining */
export const LEG_PATTERNS: Pattern[] = ['squat', 'hinge', 'lunge', 'calf'];

export const EXERCISES: Exercise[] = [
  // Beine und Hüfte
  { id: 'back_squat', name: { de: 'Kniebeuge mit Langhantel', en: 'Barbell back squat' }, pattern: 'squat', needs: ['barbell'], muscles: ['quads', 'glutes'] },
  { id: 'goblet_squat', name: { de: 'Kniebeuge mit Kurzhantel (Goblet Squat)', en: 'Goblet squat' }, pattern: 'squat', needs: ['dumbbells', 'kettlebell'], muscles: ['quads', 'glutes'] },
  { id: 'leg_press', name: { de: 'Beinpresse', en: 'Leg press' }, pattern: 'squat', needs: ['machines'], muscles: ['quads', 'glutes'] },
  { id: 'bw_squat', name: { de: 'Kniebeuge ohne Gewicht', en: 'Bodyweight squat' }, pattern: 'squat', needs: [], muscles: ['quads', 'glutes'] },
  { id: 'deadlift', name: { de: 'Kreuzheben mit Langhantel', en: 'Barbell deadlift' }, pattern: 'hinge', needs: ['barbell'], muscles: ['hamstrings', 'glutes', 'back'], heavyLoad: true },
  { id: 'hip_thrust', name: { de: 'Hip Thrust an der Bank', en: 'Bench hip thrust' }, pattern: 'hinge', needs: ['barbell', 'dumbbells'], muscles: ['glutes', 'hamstrings'] },
  { id: 'rdl_db', name: { de: 'Rumänisches Kreuzheben mit Kurzhanteln', en: 'Dumbbell Romanian deadlift' }, pattern: 'hinge', needs: ['dumbbells'], muscles: ['hamstrings', 'glutes'] },
  { id: 'kb_swing', name: { de: 'Kettlebell Swing', en: 'Kettlebell swing' }, pattern: 'hinge', needs: ['kettlebell'], muscles: ['glutes', 'hamstrings'] },
  { id: 'glute_bridge', name: { de: 'Glute Bridge (Becken heben am Boden)', en: 'Glute bridge' }, pattern: 'hinge', needs: [], muscles: ['glutes'] },
  { id: 'glute_bridge_single', name: { de: 'Glute Bridge einbeinig', en: 'Single-leg glute bridge' }, pattern: 'hinge', needs: [], muscles: ['glutes', 'hamstrings'], perSide: true },
  { id: 'split_squat', name: { de: 'Bulgarische Kniebeuge', en: 'Bulgarian split squat' }, pattern: 'lunge', needs: [], muscles: ['quads', 'glutes'], perSide: true },
  { id: 'walking_lunge', name: { de: 'Ausfallschritte im Gehen', en: 'Walking lunge' }, pattern: 'lunge', needs: [], muscles: ['quads', 'glutes'] },
  { id: 'calf_raise', name: { de: 'Wadenheben', en: 'Calf raise' }, pattern: 'calf', needs: [], muscles: ['calves'], manualOnly: true },
  // Oberkörper drücken
  { id: 'bench', name: { de: 'Bankdrücken mit Langhantel', en: 'Barbell bench press' }, pattern: 'push_h', needs: ['barbell'], muscles: ['chest', 'triceps'] },
  { id: 'db_bench', name: { de: 'Bankdrücken mit Kurzhanteln', en: 'Dumbbell bench press' }, pattern: 'push_h', needs: ['dumbbells'], muscles: ['chest', 'triceps'] },
  { id: 'pushup', name: { de: 'Liegestütze', en: 'Push-up' }, pattern: 'push_h', needs: [], muscles: ['chest', 'triceps'] },
  { id: 'ohp', name: { de: 'Schulterdrücken mit Langhantel', en: 'Barbell overhead press' }, pattern: 'push_v', needs: ['barbell'], muscles: ['shoulders', 'triceps'] },
  { id: 'db_ohp', name: { de: 'Schulterdrücken mit Kurzhanteln', en: 'Dumbbell shoulder press' }, pattern: 'push_v', needs: ['dumbbells', 'kettlebell'], muscles: ['shoulders'] },
  { id: 'pike_pushup', name: { de: 'Liegestütze in Dachstellung (Pike Push-up)', en: 'Pike push-up' }, pattern: 'push_v', needs: [], muscles: ['shoulders'] },
  // Oberkörper ziehen
  { id: 'row_bb', name: { de: 'Rudern mit Langhantel', en: 'Barbell row' }, pattern: 'pull_h', needs: ['barbell'], muscles: ['back', 'biceps'] },
  { id: 'row_db', name: { de: 'Rudern einarmig mit Kurzhantel', en: 'One-arm dumbbell row' }, pattern: 'pull_h', needs: ['dumbbells', 'kettlebell'], muscles: ['back', 'biceps'], perSide: true },
  { id: 'cable_row', name: { de: 'Rudern am Kabelzug', en: 'Seated cable row' }, pattern: 'pull_h', needs: ['machines'], muscles: ['back'] },
  { id: 'band_row', name: { de: 'Rudern mit Band', en: 'Band row' }, pattern: 'pull_h', needs: ['bands'], muscles: ['back'] },
  { id: 'face_pull', name: { de: 'Face Pull (Seil zum Gesicht ziehen)', en: 'Face pull' }, pattern: 'pull_h', needs: ['bands', 'machines'], muscles: ['upper_back', 'shoulders'] },
  { id: 'pullup', name: { de: 'Klimmzüge', en: 'Pull-up' }, pattern: 'pull_v', needs: ['pullupbar'], muscles: ['lats', 'biceps'] },
  { id: 'lat_pulldown', name: { de: 'Latziehen', en: 'Lat pulldown' }, pattern: 'pull_v', needs: ['machines'], muscles: ['lats'] },
  // Rumpf und Arme
  { id: 'plank', name: { de: 'Unterarmstütz (Plank)', en: 'Plank' }, pattern: 'core', needs: [], muscles: ['core'], timed: true },
  { id: 'side_plank', name: { de: 'Seitstütz', en: 'Side plank' }, pattern: 'core', needs: [], muscles: ['core'], timed: true, perSide: true },
  { id: 'dead_bug', name: { de: 'Dead Bug (Arme und Beine im Wechsel strecken)', en: 'Dead bug' }, pattern: 'core', needs: [], muscles: ['core'] },
  { id: 'bird_dog', name: { de: 'Bird Dog (Vierfüßlerstand, Arm und Bein strecken)', en: 'Bird dog' }, pattern: 'core', needs: [], muscles: ['core', 'lower_back'], perSide: true },
  { id: 'back_extension', name: { de: 'Rückenheben in Bauchlage', en: 'Prone back extension' }, pattern: 'core', needs: [], muscles: ['lower_back', 'glutes'] },
  { id: 'pallof', name: { de: 'Pallof Press (Band seitlich halten)', en: 'Pallof press' }, pattern: 'core', needs: ['bands', 'machines'], muscles: ['core'], perSide: true },
  { id: 'russian_twist', name: { de: 'Russian Twist', en: 'Russian twist' }, pattern: 'core', needs: [], muscles: ['core'], sport: 'combat' },
  { id: 'curl', name: { de: 'Bizeps-Curls', en: 'Biceps curl' }, pattern: 'arms', needs: ['dumbbells', 'bands'], muscles: ['biceps'] },
  { id: 'dips', name: { de: 'Dips an Bank oder Barren', en: 'Bench or bar dips' }, pattern: 'arms', needs: [], muscles: ['triceps'] },
  // Athletik
  { id: 'broad_jump', name: { de: 'Standweitsprung', en: 'Broad jump' }, pattern: 'power', needs: [], muscles: ['legs'] },
  { id: 'box_jump', name: { de: 'Sprung auf eine Erhöhung (Box Jump)', en: 'Box jump' }, pattern: 'power', needs: [], muscles: ['legs'] },
  { id: 'mb_slam', name: { de: 'Medizinball-Slam', en: 'Med ball slam' }, pattern: 'power', needs: ['medball'], muscles: ['full'] },
  { id: 'burpee_iv', name: { de: 'Burpee-Intervalle', en: 'Burpee intervals' }, pattern: 'conditioning', needs: [], muscles: ['full'], timed: true },
  { id: 'sprint_10', name: { de: 'Kurze Sprints (10 m, bei Football 10 Yards)', en: 'Short sprints (10 m / 10 yd)' }, pattern: 'speed', needs: [], muscles: ['legs'] },
  { id: 'pro_agility', name: { de: 'Pendellauf 5-10-5', en: 'Pro agility shuttle (5-10-5)' }, pattern: 'speed', needs: [], muscles: ['legs'] },
  { id: 'three_point_start', name: { de: 'Starts aus dem Three-Point-Stance', en: 'Three-point stance starts' }, pattern: 'speed', needs: [], muscles: ['legs'], sport: 'football' },
  { id: 'mb_chest_throw', name: { de: 'Medizinball-Brustwurf', en: 'Med ball chest pass' }, pattern: 'power', needs: ['medball'], muscles: ['chest', 'full'], sport: 'football' },
  { id: 'mb_rot_throw', name: { de: 'Medizinball-Drehwurf', en: 'Med ball rotational throw' }, pattern: 'power', needs: ['medball', 'bands'], muscles: ['core', 'full'] },
  { id: 'shadow_rounds', name: { de: 'Schattenbox-Runden', en: 'Shadow boxing rounds' }, pattern: 'combat', needs: [], muscles: ['full'], timed: true, sport: 'combat' },
  { id: 'sprawl_iv', name: { de: 'Sprawl-Intervalle', en: 'Sprawl intervals' }, pattern: 'conditioning', needs: [], muscles: ['full'], timed: true, sport: 'combat' },
  { id: 'neck_iso', name: { de: 'Nacken halten (isometrisch)', en: 'Neck isometrics' }, pattern: 'core', needs: [], muscles: ['neck'], timed: true, manualOnly: true },
  // Beweglichkeit (Ende der Einheit)
  { id: 'mob_hip_flexor', name: { de: 'Hüftbeuger dehnen im Kniestand', en: 'Half-kneeling hip flexor stretch' }, pattern: 'mobility', needs: [], muscles: ['hip_flexors'], timed: true, perSide: true },
  { id: 'mob_90_90', name: { de: '90/90-Hüftdrehung', en: '90/90 hip switch' }, pattern: 'mobility', needs: [], muscles: ['hips'] },
  { id: 'mob_cat_cow', name: { de: 'Katze-Kuh', en: 'Cat-cow' }, pattern: 'mobility', needs: [], muscles: ['spine'] },
  { id: 'mob_t_spine', name: { de: 'Brustwirbelsäule drehen im Vierfüßlerstand', en: 'Quadruped thoracic rotation' }, pattern: 'mobility', needs: [], muscles: ['upper_back'], perSide: true },
  { id: 'mob_lunge_rot', name: { de: 'Ausfallschritt mit Drehung', en: 'Lunge with rotation' }, pattern: 'mobility', needs: [], muscles: ['hips', 'upper_back'], perSide: true },
  { id: 'mob_calf', name: { de: 'Wade dehnen an der Wand', en: 'Wall calf stretch' }, pattern: 'mobility', needs: [], muscles: ['calves'], timed: true, perSide: true },
  { id: 'mob_hamstring', name: { de: 'Oberschenkelrückseite dehnen im Stehen', en: 'Standing hamstring stretch' }, pattern: 'mobility', needs: [], muscles: ['hamstrings'], timed: true, perSide: true },
  // Büro-Pause
  { id: 'office_shoulders', name: { de: 'Schulterkreisen und Schulterblätter zusammenziehen', en: 'Shoulder rolls and blade squeezes' }, pattern: 'office', needs: [], muscles: ['upper_back'], timed: true },
  { id: 'office_rotation', name: { de: 'Oberkörper drehen im Sitzen', en: 'Seated torso rotation' }, pattern: 'office', needs: [], muscles: ['upper_back'], perSide: true },
  { id: 'office_sit_stand', name: { de: 'Aufstehen und Hinsetzen', en: 'Sit-to-stand' }, pattern: 'office', needs: [], muscles: ['quads', 'glutes'] },
  { id: 'office_hip_flexor', name: { de: 'Hüftbeuger dehnen im Stehen', en: 'Standing hip flexor stretch' }, pattern: 'office', needs: [], muscles: ['hip_flexors'], timed: true, perSide: true },
  { id: 'office_calf', name: { de: 'Wadenheben am Schreibtisch', en: 'Desk calf raise' }, pattern: 'office', needs: [], muscles: ['calves'] },
];

export const exerciseById = (id: string) => EXERCISES.find((e) => e.id === id);
