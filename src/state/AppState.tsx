import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";

import { de, type Dictionary } from "@/i18n/de";
import { en } from "@/i18n/en";
import { loadCachedCatalog, refreshCatalog } from "@/lib/exerciseStore";
import { generatePlan } from "@/lib/planGenerator";
import type { LevelTestRun } from "@/lib/levelTest";
import type { VisionSetRecord } from "@/lib/pose/summary";
import type { Calibration } from "@/lib/vision/engine";
import type { UserTargets } from "@/lib/vision/evaluate";
import type { CheckIn } from "@/lib/readiness";
import { supabase } from "@/lib/supabase";
import {
  belongsToOther,
  deleteAccount as deleteRemoteAccount,
  download,
  mergeLocal,
  pickNewer,
  upload,
  type SyncedData,
} from "@/lib/sync";
import type {
  ChatMessage,
  Lang,
  Plan,
  Profile,
  WeightEntry,
  WorkoutLog,
} from "@/lib/types";
import { palettes, type ColorScheme, type Palette } from "@/theme/colors";
import { APP_NAME, STORAGE_KEY } from "@/config/brand";

/** design: Version des Looks. Bei einem neuen Look wird einmalig auf das dunkle Markendesign umgestellt. */
type Settings = {
  language: "system" | Lang;
  theme: "system" | ColorScheme;
  design?: number;
  /** RABYFIT Vision: Kamera-Analyse anbieten (Standard an, jederzeit abschaltbar) */
  vision?: boolean;
  /** Sprachansagen während der Kamera-Analyse */
  visionVoice?: boolean;
  /** Einführung schon gesehen: aus dem Training direkt live starten */
  visionIntroSeen?: boolean;
  /** Gewählte Variante je Übungsfamilie (z. B. squat → squat_lowbar) */
  visionProfile?: Record<string, string>;
  /** Persönliche Kalibrierung je Variante (nur auf dem Handy) */
  visionCalibrations?: Record<string, Calibration>;
  /** Verfügbare Gewichtsstufen je Gerät (kg) */
  weightSteps?: Partial<Record<string, number>>;
  /** Eigene Zielbereiche je Variante */
  visionTargets?: Record<string, UserTargets>;
};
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
  /** Kamera-Auswertungen (nur Zahlen, kein Bild), nur auf dem Handy, neueste zuerst */
  visionSets: VisionSetRecord[];
  /** Zeitpunkt der letzten Änderung an synchronisierten Daten (für "neuester gewinnt") */
  changedAt?: string;
  /** Konto, zu dem die Daten auf dem Handy gehören (gesetzt beim ersten Abgleich) */
  ownerId?: string;
};

const initial: Persisted = {
  settings: { language: "system", theme: "dark", design: DESIGN_VERSION },
  profile: null,
  plan: null,
  logs: [],
  weights: [],
  water: { date: "", ml: 0 },
  chat: [],
  checkins: [],
  levelTests: [],
  visionSets: [],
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
  saveVisionSet: (r: VisionSetRecord) => void;
  clearVisionSets: () => void;
  resetAll: () => void;
  /** Online-Konto (nur wenn Supabase eingerichtet ist) */
  cloudAvailable: boolean;
  account: { id: string; email: string } | null;
  syncStatus: "off" | "syncing" | "saved" | "error";
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
};

const AppContext = createContext<Ctx | null>(null);

const dictionaries: Record<Lang, Dictionary> = { de, en };

function lookup(dict: Dictionary, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split(".")) {
    if (
      cur &&
      typeof cur === "object" &&
      part in (cur as Record<string, unknown>)
    ) {
      cur = (cur as Record<string, unknown>)[part];
    } else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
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
        const outdated = !!saved.profile && !("lifestyle" in saved.profile);
        // Ältere Versionen standen auf „wie das Handy“ und wirkten im hellen Modus blass: einmalig auf das dunkle Markendesign
        const settings =
          saved.settings && saved.settings.design !== DESIGN_VERSION
            ? {
                ...saved.settings,
                theme: "dark" as const,
                design: DESIGN_VERSION,
              }
            : (saved.settings ?? initial.settings);
        setState({
          ...initial,
          ...saved,
          settings,
          ...(outdated ? { profile: null, plan: null } : {}),
        });
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready)
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(
        () => undefined,
      );
  }, [state, ready]);

  // Übungsbibliothek: zuerst den Stand vom Handy, dann (falls verbunden) nur die Änderungen aus der Datenbank
  useEffect(() => {
    loadCachedCatalog().then(() =>
      supabase ? refreshCatalog(supabase) : undefined,
    );
  }, []);

  // ---------- Online-Konto und Sicherung ----------
  const [account, setAccount] = useState<{ id: string; email: string } | null>(
    null,
  );
  const [syncStatus, setSyncStatus] = useState<Ctx["syncStatus"]>("off");
  const synced = useRef(false); // erster Abgleich nach dem Anmelden erledigt
  const fromRemote = useRef(false); // nächste Änderung kam vom Server, nicht hochladen

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      setAccount(u ? { id: u.id, email: u.email ?? "" } : null);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      synced.current = false;
      setAccount(u ? { id: u.id, email: u.email ?? "" } : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const syncedData = (p: Persisted): SyncedData => ({
    profile: p.profile,
    plan: p.plan,
    logs: p.logs,
    weights: p.weights,
    checkins: p.checkins,
    levelTests: p.levelTests,
  });

  // Erster Abgleich nach dem Anmelden: neuerer Stand gewinnt
  useEffect(() => {
    if (!supabase || !account || !ready || synced.current) return;
    const sb = supabase;
    setSyncStatus("syncing");
    download(sb, account.id)
      .then(async (remote) => {
        // Daten einer anderen Person auf diesem Handy: nicht hochladen, sondern durch den Stand dieses Kontos ersetzen
        if (belongsToOther(state.ownerId, account.id)) {
          const fresh: Persisted = {
            ...initial,
            settings: state.settings,
            ownerId: account.id,
          };
          fromRemote.current = true;
          setState(
            remote
              ? {
                  ...fresh,
                  ...mergeLocal(remote.data, syncedData(initial)),
                  changedAt: remote.at,
                }
              : fresh,
          );
          synced.current = true;
          setSyncStatus("saved");
          return;
        }
        const which = pickNewer(state.changedAt, remote?.at);
        if (remote && which === "remote") {
          fromRemote.current = true;
          setState((p) => ({
            ...p,
            ...mergeLocal(remote.data, syncedData(p)),
            changedAt: remote.at,
            ownerId: account.id,
          }));
        } else {
          await upload(
            sb,
            account.id,
            syncedData(state),
            state.changedAt ?? new Date().toISOString(),
          );
          setState((p) => ({ ...p, ownerId: account.id }));
        }
        synced.current = true;
        setSyncStatus("saved");
      })
      .catch(() => setSyncStatus("error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, ready]);

  // Jede Änderung merken und kurz danach hochladen
  const firstRun = useRef(true);
  useEffect(() => {
    if (!ready) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (fromRemote.current) {
      fromRemote.current = false;
      return;
    }
    const at = new Date().toISOString();
    setState((p) => ({ ...p, changedAt: at }));
    if (!supabase || !account || !synced.current) return;
    const sb = supabase;
    setSyncStatus("syncing");
    const id = setTimeout(() => {
      upload(sb, account.id, syncedData(state), at)
        .then(() => setSyncStatus("saved"))
        .catch(() => setSyncStatus("error"));
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.profile,
    state.plan,
    state.logs,
    state.weights,
    state.checkins,
    state.levelTests,
  ]);

  const lang: Lang = useMemo(() => {
    if (state.settings.language !== "system") return state.settings.language;
    const code = getLocales()[0]?.languageCode ?? "de";
    return code === "de" ? "de" : "en";
  }, [state.settings.language]);

  const scheme: ColorScheme =
    state.settings.theme === "system"
      ? systemScheme === "light"
        ? "light"
        : "dark"
      : state.settings.theme;

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      let s = lookup(dictionaries[lang], key) ?? lookup(de, key) ?? key;
      for (const [k, v] of Object.entries({ app: APP_NAME, ...params }))
        s = s.replaceAll(`{{${k}}}`, String(v));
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
    setSettings: (s) =>
      setState((p) => ({ ...p, settings: { ...p.settings, ...s } })),
    completeOnboarding: (profile) =>
      setState((p) => ({
        ...p,
        profile,
        plan: generatePlan(profile),
      })),
    saveLevelTest: (r) =>
      setState((p) => {
        const profile = p.profile
          ? { ...p.profile, level: r.level }
          : p.profile;
        return {
          ...p,
          levelTests: [r, ...p.levelTests].slice(0, 24),
          profile,
          plan: profile ? generatePlan(profile) : p.plan,
        };
      }),
    saveVisionSet: (r) =>
      setState((p) => ({
        ...p,
        visionSets: [r, ...(p.visionSets ?? [])].slice(0, 300),
      })),
    clearVisionSets: () => setState((p) => ({ ...p, visionSets: [] })),
    regeneratePlan: () =>
      setState((p) =>
        p.profile ? { ...p, plan: generatePlan(p.profile) } : p,
      ),
    addLog: (l) => setState((p) => ({ ...p, logs: [l, ...p.logs] })),
    addWeight: (kg) =>
      setState((p) => ({
        ...p,
        weights: [
          ...p.weights.filter((w) => w.date !== todayKey()),
          { date: todayKey(), kg },
        ].sort((a, b) => a.date.localeCompare(b.date)),
      })),
    addWater: (ml) =>
      setState((p) => {
        const base = p.water.date === todayKey() ? p.water.ml : 0;
        return { ...p, water: { date: todayKey(), ml: base + ml } };
      }),
    setChat: (chat) => setState((p) => ({ ...p, chat })),
    saveCheckIn: (c) =>
      setState((p) => ({
        ...p,
        checkins: [c, ...p.checkins.filter((x) => x.date !== c.date)].slice(
          0,
          90,
        ),
      })),
    resetAll: () => setState({ ...initial, settings: state.settings }),
    cloudAvailable: !!supabase,
    account,
    syncStatus: account ? syncStatus : "off",
    signIn: async (email, password) => {
      if (!supabase) return "offline";
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return error ? error.message : null;
    },
    signUp: async (email, password) => {
      if (!supabase) return "offline";
      const { error } = await supabase.auth.signUp({ email, password });
      return error ? error.message : null;
    },
    signOut: async () => {
      if (supabase) await supabase.auth.signOut();
    },
    deleteAccount: async () => {
      if (!supabase) return "offline";
      try {
        await deleteRemoteAccount(supabase);
        setState({ ...initial, settings: state.settings, ownerId: undefined });
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "error";
      }
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
