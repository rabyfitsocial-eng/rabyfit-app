import { sportKind } from './planGenerator';
import type { Lang, Profile } from './types';

type Tip = { de: string; en: string };

const GENERAL: Tip[] = [
  { de: 'Steigere dich in kleinen Schritten: Wenn alle Sätze sauber klappen, nächstes Mal 2,5 kg mehr.', en: 'Progress in small steps: when every set feels clean, add 2.5 kg next time.' },
  { de: 'Gönn dir Erholung: 7 bis 9 Stunden Schlaf machen dein Training leichter.', en: 'Give yourself recovery: 7 to 9 hours of sleep make training easier.' },
  { de: 'Saubere Technik vor mehr Gewicht. Lieber eine Wiederholung weniger und dafür kontrolliert.', en: 'Clean technique before more weight. Better one rep less, but controlled.' },
];

const SPORT: Record<'football' | 'combat', Tip[]> = {
  football: [
    { de: 'Sprints immer frisch: Athletik vor dem Krafttraining, mit voller Pause zwischen den Läufen.', en: 'Sprint fresh: do speed work before strength, with full rest between reps.' },
    { de: 'Am Tag vor dem Spiel: nur kurz und locker bewegen, keine schweren Sätze.', en: 'Day before a game: keep it short and light, no heavy sets.' },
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
