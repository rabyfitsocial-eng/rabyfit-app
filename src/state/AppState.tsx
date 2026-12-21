import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { de, type Dictionary } from '@/i18n/de';
import { en } from '@/i18n/en';
import { generatePlan } from '@/lib/planGenerator';
import type { LevelTestRun } from '@/lib/levelTest';
import type { CheckIn } from '@/lib/readiness';
import type { ChatMessage, Lang, Plan, Profile, WeightEntry, WorkoutLog } from '@/lib/types';
import { palettes, type ColorScheme, type Palette } from '@/theme/colors';
import { APP_NAME, STORAGE_KEY } from '@/config/brand';


/** design: Version des Looks. Bei einem neuen Look wird einmalig auf das dunkle Markendesign umgestellt. */
type Settings = { language: 'system' | Lang; theme: 'system' | ColorScheme; design?: number };
const DESIGN_VERSION = 2;

type Persisted = {
  settings: Settings;
  profile: Profile | null;
  plan: Plan | null;
  logs: WorkoutLog[];
  weights: WeightEntry[];
  water: { date: string; ml: number };
  chat: ChatMessage[];
  /** Recovery-Tages-Checks, neueste zuerst, höchstens 90 */
  checkins: CheckIn[];
  /** Level-Tests, neueste zuerst */
  levelTests: LevelTestRun[];
};

const initial: Persisted = {
  settings: { language: 'system', theme: 'dark', design: DESIGN_VERSION },
  profile: null,
  plan: null,
  logs: [],
  weights: [],
  water: { date: '', ml: 0 },
  chat: [],
  checkins: [],
  levelTests: [],
};

export const todayKey = () => new Date().toISOString().slice(0, 10);

type Ctx = Persisted & {
  ready: boolean;
  lang: Lang;
  scheme: ColorScheme;
  colors: Palette;
  t: (key: string, params?: Record<string, string | number>) => string;
  setSettings: (s: Partial<Settings>) => void;
  completeOnboarding: (p: Profile) => void;
  regeneratePlan: () => void;
  addLog: (l: WorkoutLog) => void;
  addWeight: (kg: number) => void;
  addWater: (ml: number) => void;
  setChat: (c: ChatMessage[]) => void;
  saveCheckIn: (c: CheckIn) => void;
  /** Speichert den Test, übernimmt das Level ins Profil und passt den Plan an */
  saveLevelTest: (r: LevelTestRun) => void;
  resetAll: () => void;
};

const AppContext = createContext<Ctx | null>(null);

const dictionaries: Record<Lang, Dictionary> = { de, en };

function lookup(dict: Dictionary, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else return undefined;
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [ready, setReady] = useState(false);
  const systemScheme = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<Persisted>;
        // Profile aus der Zeit vor den neuen Fragen (ohne Alltag) werden neu abgefragt
        const outdated = !!saved.profile && !('lifestyle' in saved.profile);
        // Ältere Versionen standen auf „wie das Handy“ und wirkten im hellen Modus blass: einmalig auf das dunkle Markendesign
        const settings =
          saved.settings && saved.settings.design !== DESIGN_VERSION
            ? { ...saved.settings, theme: 'dark' as const, design: DESIGN_VERSION }
            : saved.settings ?? initial.settings;
        setState({ ...initial, ...saved, settings, ...(outdated ? { profile: null, plan: null } : {}) });
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [state, ready]);

  const lang: Lang = useMemo(() => {
    if (state.settings.language !== 'system') return state.settings.language;
    const code = getLocales()[0]?.languageCode ?? 'de';
    return code === 'de' ? 'de' : 'en';
  }, [state.settings.language]);

  const scheme: ColorScheme =
    state.settings.theme === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : state.settings.theme;

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      let s = lookup(dictionaries[lang], key) ?? lookup(de, key) ?? key;
      for (const [k, v] of Object.entries({ app: APP_NAME, ...params })) s = s.replaceAll(`{{${k}}}`, String(v));
      return s;
    },
    [lang],
  );

  const value: Ctx = {
    ...state,
    ready,
    lang,
    scheme,
    colors: palettes[scheme],
    t,
    setSettings: (s) => setState((p) => ({ ...p, settings: { ...p.settings, ...s } })),
    completeOnboarding: (profile) =>
      setState((p) => ({
        ...p,
        profile,
        plan: generatePlan(profile),
      })),
    saveLevelTest: (r) =>
      setState((p) => {
        const profile = p.profile ? { ...p.profile, level: r.level } : p.profile;
        return { ...p, levelTests: [r, ...p.levelTests].slice(0, 24), profile, plan: profile ? generatePlan(profile) : p.plan };
      }),
    regeneratePlan: () => setState((p) => (p.profile ? { ...p, plan: generatePlan(p.profile) } : p)),
    addLog: (l) => setState((p) => ({ ...p, logs: [l, ...p.logs] })),
    addWeight: (kg) =>
      setState((p) => ({
        ...p,
        weights: [...p.weights.filter((w) => w.date !== todayKey()), { date: todayKey(), kg }].sort((a, b) =>
          a.date.localeCompare(b.date),
        ),
      })),
    addWater: (ml) =>
      setState((p) => {
        const base = p.water.date === todayKey() ? p.water.ml : 0;
        return { ...p, water: { date: todayKey(), ml: base + ml } };
      }),
    setChat: (chat) => setState((p) => ({ ...p, chat })),
    saveCheckIn: (c) => setState((p) => ({ ...p, checkins: [c, ...p.checkins.filter((x) => x.date !== c.date)].slice(0, 90) })),
    resetAll: () => setState({ ...initial, settings: state.settings }),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
