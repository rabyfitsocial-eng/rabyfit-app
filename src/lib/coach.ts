import { exerciseById } from './exercises';
import { sportKind } from './planGenerator';
import { supabase } from './supabase';
import type { ChatMessage, Lang, Plan, Profile } from './types';

export type CoachContext = { profile: Profile; plan: Plan | null; lang: Lang };

/** Kurze, datensparsame Zusammenfassung für den Coach (nur was er braucht). */
function contextSummary({ profile, plan, lang }: CoachContext) {
  return {
    lang,
    goal: profile.goal,
    level: profile.level,
    daysPerWeek: profile.daysPerWeek,
    location: profile.location,
    equipment: profile.equipment,
    lifestyle: profile.lifestyle,
    sessionMinutes: profile.sessionMinutes,
    sport: profile.sportDetail ?? profile.sportCategory,
    plan: plan?.days.map((d) => ({
      title: d.title[lang],
      exercises: d.exercises.map((e) => `${exerciseById(e.exerciseId)?.name[lang]} ${e.sets}x${e.reps}`),
    })),
  };
}

export const coachIsLive = () => supabase !== null;

export async function askCoach(history: ChatMessage[], ctx: CoachContext): Promise<string> {
  if (!supabase) return demoReply(history[history.length - 1]?.text ?? '', ctx);

  const { data, error } = await supabase.functions.invoke<{ reply: string }>('coach', {
    body: {
      context: contextSummary(ctx),
      messages: history.slice(-20).map((m) => ({ role: m.role, content: m.text })),
    },
  });
  if (error || !data?.reply) throw error ?? new Error('empty reply');
  return data.reply;
}

/** Offline-Antworten, bis die echte KI über Supabase verbunden ist. */
function demoReply(question: string, { profile, lang }: CoachContext): string {
  const q = question.toLowerCase();
  const de = lang === 'de';
  if (/kürzer|shorter|zeit|time/.test(q)) {
    return de
      ? 'Klar. Wenn du wenig Zeit hast: Mach pro Übung einen Satz weniger und kombiniere je zwei Übungen als Supersatz (z. B. Drücken + Ziehen). So sparst du etwa 15 Minuten, ohne den Trainingsreiz zu verlieren.'
      : 'Sure. Short on time? Drop one set per exercise and pair exercises as supersets (e.g. push + pull). That saves about 15 minutes while keeping the training effect.';
  }
  if (/spiel|game|wettkampf|kampf|fight|match/.test(q)) {
    return de
      ? '3 bis 4 Stunden vorher: eine kohlenhydratreiche Mahlzeit mit etwas Eiweiß und wenig Fett, z. B. Reis mit Hähnchen. 30 bis 60 Minuten vorher bei Bedarf eine Banane. Und über den Tag verteilt genug trinken.'
      : '3 to 4 hours before: a carb-rich meal with some protein and little fat, e.g. rice and chicken. 30 to 60 minutes before, a banana if needed. And drink enough throughout the day.';
  }
  if (/muskelkater|sore|schmerz|pain/.test(q)) {
    return de
      ? 'Muskelkater ist normal, vor allem am Anfang. Lockere Bewegung, Schlaf und genug Eiweiß helfen. Trainier die betroffene Muskelgruppe leichter oder einen Tag später. Bei stechenden Schmerzen oder Gelenkschmerzen bitte ärztlich abklären lassen.'
      : "Soreness is normal, especially early on. Light movement, sleep and enough protein help. Train that muscle group lighter or a day later. For sharp or joint pain, please see a doctor.";
  }
  if (/explosiv|explosive|schnell|speed|sprint|power/.test(q)) {
    return de
      ? `Explosivität kommt aus Kraft plus schneller Ausführung. Behalte deine Grundübungen schwer und mach vorher 3 bis 5 Sätze Sprünge oder Würfe mit voller Intensität und langer Pause.${sportKind(profile) === 'football' ? ' Für Football zusätzlich kurze Sprints über 10 Yards aus dem Stand.' : sportKind(profile) === 'combat' ? ' Für Kampfsport besonders Rotationswürfe mit dem Medizinball.' : ''}`
      : `Explosiveness comes from strength plus fast execution. Keep your main lifts heavy and do 3 to 5 sets of jumps or throws at full intensity with long rest first.${sportKind(profile) === 'football' ? ' For football, add short 10-yard sprints from a stance.' : sportKind(profile) === 'combat' ? ' For combat sports, focus on rotational med ball throws.' : ''}`;
  }
  return de
    ? 'Gute Frage. Im Demo-Modus kann ich nur einfache Antworten geben. Sobald die KI verbunden ist, beantworte ich das passend zu deinem Plan und deinen Daten.'
    : "Good question. In demo mode I can only give simple answers. Once the AI is connected, I'll answer based on your plan and data.";
}
