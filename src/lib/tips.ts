import { sportKind } from './planGenerator';
import type { Lang, Profile } from './types';

type Tip = { de: string; en: string };

const GENERAL: Tip[] = [
  { de: 'Steigere dich in kleinen Schritten: Wenn alle Sätze sauber klappen, nächstes Mal 2,5 kg mehr.', en: 'Progress in small steps: when every set feels clean, add 2.5 kg next time.' },
  { de: 'Schlaf ist dein stärkstes Supplement. Ziel: 7 bis 9 Stunden.', en: 'Sleep is your strongest supplement. Aim for 7 to 9 hours.' },
  { de: 'Verteile dein Eiweiß auf 3 bis 5 Mahlzeiten mit je 25 bis 40 g.', en: 'Spread your protein over 3 to 5 meals of 25 to 40 g each.' },
];

const SPORT: Record<'football' | 'combat', Tip[]> = {
  football: [
    { de: 'Sprints immer frisch: Athletik vor dem Krafttraining, mit voller Pause zwischen den Läufen.', en: 'Sprint fresh: do speed work before strength, with full rest between reps.' },
    { de: 'Am Tag vor dem Spiel: leichtes Aufwärmen, viel trinken, kohlenhydratreich essen.', en: 'Day before a game: light warm-up, hydrate well, eat carb-rich meals.' },
  ],
  combat: [
    { de: 'Rotationskraft trainierst du mit Würfen, nicht nur mit Crunches.', en: 'Build rotational power with throws, not just crunches.' },
    { de: 'Vor dem Sparring kein schweres Beintraining. Gib deinen Beinen 48 Stunden.', en: 'No heavy leg day before sparring. Give your legs 48 hours.' },
  ],
};

export function dailyTip(profile: Profile, lang: Lang, date = new Date()) {
  const kind = sportKind(profile);
  const pool = [...GENERAL, ...(kind === 'football' || kind === 'combat' ? SPORT[kind] : [])];
  const day = Math.floor(date.getTime() / 86_400_000);
  return pool[day % pool.length][lang];
}
