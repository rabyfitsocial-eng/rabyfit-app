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
import { AppState as NativeAppState, useColorScheme } from "react-native";

import { de, type Dictionary } from "@/i18n/de";
import { en } from "@/i18n/en";
import { loadCachedCatalog, refreshCatalog } from "@/lib/exerciseStore";
import { DEFAULT_FIGURE, FIGURE_IDS, type Figure } from "@/lib/figure";
import { planBlock } from "@/lib/health";
import { nextPlan, planHints, safePlan } from "@/lib/planGenerator";
import { swapExercise } from "@/lib/schedule";
import type { LevelTestRun } from "@/lib/levelTest";
import {
  emptyNutrition,
  putEntry,
  type DiaryEntry,
  type NutritionGoal,
  type NutritionState,
} from "@/lib/nutrition";
import type { VisionSetRecord } from "@/lib/pose/summary";
import { localDay, type CheckIn } from "@/lib/readiness";
import {
  checkInToQuality,
  emptySleep,
  putSleep,
  qualityToCheckIns,
  type SleepEntry,
  type SleepState,
} from "@/lib/sleep";
import {
  addWaterTo,
  TREND_DAYS,
  type WaterDays,
  type WaterToday,
} from "@/lib/trends";
import type { Calibration } from "@/lib/vision/engine";
import type { UserTargets } from "@/lib/vision/evaluate";
import { supabase } from "@/lib/supabase";
import {
  belongsToOther,
  deleteAccount as deleteRemoteAccount,
  deleteBackup,
  download,
  nextStamp,
  reconcile,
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
import { draftToLog, type WorkoutDraft } from "@/lib/workoutDraft";
import { palettes, type ColorScheme, type Palette } from "@/theme/colors";
import { APP_NAME } from "@/config/brand";
import { draftStore, onboardingStore, stateStoreFor } from "@/state/storage";

/** design: Version des Looks. Bei einem neuen Look wird einmalig auf das dunkle Markendesign umgestellt. */
type Settings = {
  language: "system" | Lang;
  theme: "system" | ColorScheme;
  design?: number;
  /** Gewählte Trainingsfigur. Fehlt, solange niemand gewählt hat. */
  figure?: Figure;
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
  water: WaterToday;
  /** Getrunken an früheren Tagen, für den Verlauf. Nur auf dem Handy. */
  waterDays: WaterDays;
  chat: ChatMessage[];
  /** Recovery-Tages-Checks, neueste zuerst, höchstens TREND_DAYS */
  checkins: CheckIn[];
  /** Level-Tests, neueste zuerst */
  levelTests: LevelTestRun[];
  /** Kamera-Auswertungen (nur Zahlen, kein Bild), nur auf dem Handy, neueste zuerst */
  visionSets: VisionSetRecord[];
  /** Ernährung: Tagebuch, Ziel, Körperdaten. Nur auf dem Handy, wird nicht online gesichert. */
  nutrition: NutritionState;
  /** Schlaftagebuch. Nur auf dem Handy, wird nicht online gesichert. */
  sleep: SleepState;
  /** Zeitpunkt der letzten Änderung an synchronisierten Daten (entscheidet beim Abgleich über Profil und Plan) */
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
  waterDays: {},
  chat: [],
  checkins: [],
  levelTests: [],
  visionSets: [],
  nutrition: emptyNutrition,
  sleep: emptySleep,
};

const store = stateStoreFor<Persisted>();

/** Heutiger Tag in Ortszeit */
export const todayKey = () => localDay();

/** Hinweis an die Person, wenn mit den gespeicherten Daten etwas nicht stimmt */
export type DataNotice = "recovered" | "broken" | "healthMissing" | "saveFailed";

type Ctx = Persisted & {
  ready: boolean;
  /** Der Speicher ließ sich nicht lesen. Es wird nichts überschrieben, bis das Laden klappt. */
  loadFailed: boolean;
  retryLoad: () => void;
  notice: DataNotice | null;
  dismissNotice: () => void;
  lang: Lang;
  scheme: ColorScheme;
  colors: Palette;
  /** Figur für alle Bilder und Videos */
  figure: Figure;
  t: (key: string, params?: Record<string, string | number>) => string;
  setSettings: (s: Partial<Settings>) => void;
  completeOnboarding: (p: Profile) => void;
  regeneratePlan: () => void;
  /** Tauscht eine Übung dauerhaft in einer Einheit des Plans */
  swapInPlan: (dayId: string, from: string, to: string) => void;
  /** Gesundheitsangaben löschen. War deswegen kein Plan erlaubt, bleibt es ohne Plan, bis der Check neu ausgefüllt ist. */
  deleteHealth: () => void;
  /** Speichert das Training und löscht erst danach die Sicherung des laufenden Trainings */
  finishWorkout: (d: WorkoutDraft) => Promise<void>;
  addWeight: (kg: number) => void;
  addWater: (ml: number) => void;
  /** Neu eintragen oder (gleiche id) ändern */
  saveFood: (e: DiaryEntry) => void;
  removeFood: (id: string) => void;
  setNutritionGoal: (g: NutritionGoal | null) => void;
  setPhotoConsent: (on: boolean) => void;
  setChat: (c: ChatMessage[]) => void;
  saveCheckIn: (c: CheckIn) => void;
  /** Neu eintragen oder (gleiche id) ändern. Beim ersten Mal wird die Einwilligung festgehalten. */
  saveSleep: (e: SleepEntry) => void;
  removeSleep: (id: string) => void;
  /** Löscht alle Schlafdaten samt Einwilligung */
  clearSleep: () => void;
  /** Speichert den Test, übernimmt das Level ins Profil und passt den Plan an */
  saveLevelTest: (r: LevelTestRun) => void;
  saveVisionSet: (r: VisionSetRecord) => void;
  clearVisionSets: () => void;
  /** Löscht alles, bei angemeldetem Konto auch die Online-Sicherung. Gibt bei einem Fehler den Text zurück, dann wurde nichts gelöscht. */
  resetAll: () => Promise<string | null>;
  /** Online-Konto (nur wenn Supabase eingerichtet ist) */
  cloudAvailable: boolean;
  account: { id: string; email: string } | null;
  syncStatus: "off" | "syncing" | "saved" | "error";
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
};

const syncedData = (p: Persisted): SyncedData => ({
  profile: p.profile,
  plan: p.plan,
  logs: p.logs,
  weights: p.weights,
  checkins: p.checkins,
  levelTests: p.levelTests,
});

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
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  const [notice, setNotice] = useState<DataNotice | null>(null);
  const ready = phase === "ready";
  const systemScheme = useColorScheme();

  // Immer der neueste Stand, auch zwischen zwei Bildaufbauten (wichtig für Speichern und Abgleich)
  const latest = useRef<Persisted>(initial);
  const update = useCallback((fn: (p: Persisted) => Persisted) => {
    const next = fn(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setState(next);
  }, []);
  /** Wie update, merkt aber den Zeitpunkt: für alles, was online gesichert wird */
  const change = useCallback(
    (fn: (p: Persisted) => Persisted) =>
      update((p) => {
        const next = fn(p);
        return next === p ? p : { ...next, changedAt: nextStamp(p.changedAt) };
      }),
    [update],
  );

  const load = useCallback(async () => {
    setPhase("loading");
    try {
      const [res] = await Promise.all([
        store.load(),
        draftStore.load(),
        // Ein unlesbarer Zwischenstand der Einrichtung darf den Start nicht aufhalten
        onboardingStore.load().catch(() => undefined),
      ]);
      if (res.status === "broken") setNotice("broken");
      if (res.status === "ok") {
        const saved = res.data;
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
        const profile = outdated ? null : (saved.profile ?? null);
        const loaded: Persisted = {
          ...initial,
          ...saved,
          settings,
          profile,
          // Ohne lesbare Gesundheitsangaben kein Plan, bis der Check neu ausgefüllt ist
          plan: res.healthMissing
            ? null
            : safePlan(saved.plan ?? null, profile),
        };
        update(() => loaded);
        if (res.recovered) setNotice("recovered");
        else if (res.healthMissing) setNotice("healthMissing");
        // Kopie des gelesenen Stands. Klappt das nicht, läuft die App trotzdem.
        if (!res.recovered) store.backup(loaded).catch(() => undefined);
        // Abgestürzt zwischen „Training gespeichert“ und „Sicherung gelöscht“
        const draft = draftStore.get();
        if (draft && loaded.logs.some((l) => l.id === draft.id))
          draftStore.set(null).catch(() => undefined);
      }
      setPhase("ready");
    } catch {
      setPhase("failed");
    }
  }, [update]);

  useEffect(() => {
    void load();
  }, [load]);

  const persist = useCallback(async () => {
    try {
      await store.save(latest.current);
      setNotice((n) => (n === "saveFailed" ? null : n));
      return true;
    } catch {
      setNotice("saveFailed");
      return false;
    }
  }, []);

  useEffect(() => {
    if (ready) void persist();
  }, [state, ready, persist]);
  // Übungsbibliothek: zuerst den Stand vom Handy, dann (falls verbunden) nur die Änderungen aus der Datenbank
  useEffect(() => {
    loadCachedCatalog().then(() =>
      supabase ? refreshCatalog(supabase) : undefined,
    );
  }, []);

  // ---------- Online-Konto und Sicherung ----------
  const [account, setAccount] = useState<Ctx["account"]>(null);
  const [syncStatus, setSyncStatus] = useState<Ctx["syncStatus"]>("off");
  const accountRef = useRef<Ctx["account"]>(null);
  const syncing = useRef<Promise<void> | null>(null);
  const syncAgain = useRef(false);
  const syncPaused = useRef(false); // während alles gelöscht wird
  const syncedAt = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!supabase) return;
    const take = (u?: { id: string; email?: string } | null) => {
      if ((u?.id ?? null) === (accountRef.current?.id ?? null)) return;
      accountRef.current = u ? { id: u.id, email: u.email ?? "" } : null;
      syncedAt.current = undefined;
      setAccount(accountRef.current);
    };
    supabase.auth.getSession().then(({ data }) => take(data.session?.user));
    const { data } = supabase.auth.onAuthStateChange((_e, session) =>
      take(session?.user),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  /** Abgleich: herunterladen, zusammenführen, hochladen. Läuft immer nur einmal gleichzeitig. */
  const syncNow = useCallback((): Promise<void> => {
    if (!supabase || !accountRef.current || syncPaused.current)
      return Promise.resolve();
    const sb = supabase;
    syncAgain.current = true;
    syncing.current ??= (async () => {
      setSyncStatus("syncing");
      try {
        while (syncAgain.current && accountRef.current && !syncPaused.current) {
          syncAgain.current = false;
          const id = accountRef.current.id;
          const remote = await download(sb, id);
          if (accountRef.current?.id !== id || syncPaused.current) {
            syncAgain.current = true;
            continue;
          }
          // Daten einer anderen Person auf diesem Handy: nicht hochladen, sondern durch den Stand dieses Kontos ersetzen
          if (belongsToOther(latest.current.ownerId, id)) {
            await draftStore.set(null);
            update((p) => ({ ...initial, settings: p.settings }));
          }
          update((p) => {
            const r = reconcile(
              syncedData(p),
              p.changedAt,
              remote,
              p.ownerId === id,
            );
            return { ...p, ...r.data, changedAt: r.at, ownerId: id };
          });
          const now = latest.current;
          // Ein leeres Handy lädt nichts hoch
          if (now.profile || now.logs.length)
            await upload(sb, id, syncedData(now), now.changedAt ?? nextStamp());
          syncedAt.current = now.changedAt;
          if (latest.current.changedAt !== now.changedAt)
            syncAgain.current = true;
        }
        setSyncStatus("saved");
      } catch {
        setSyncStatus("error");
      } finally {
        syncing.current = null;
      }
    })();
    return syncing.current;
  }, [update]);

  // Nach dem Anmelden sofort, danach kurz nach jeder Änderung
  const accountId = account?.id;
  useEffect(() => {
    if (!ready || !accountId) return;
    if (syncedAt.current && state.changedAt === syncedAt.current) return;
    const id = setTimeout(syncNow, syncedAt.current ? 1500 : 0);
    return () => clearTimeout(id);
  }, [ready, accountId, state.changedAt, syncNow]);

  // Beim Zurückkehren in die App: Stand von anderen Geräten holen und Fehlgeschlagenes nachholen
  useEffect(() => {
    if (!ready || !accountId) return;
    const sub = NativeAppState.addEventListener("change", (s) => {
      if (s === "active") void syncNow();
    });
    return () => sub.remove();
  }, [ready, accountId, syncNow]);

  /** Löscht alles auf dem Handy: Daten, Kopien, verschlüsselte Angaben, laufendes Training */
  const wipeLocal = async () => {
    await draftStore.set(null);
    await onboardingStore.set(null);
    await store.wipe();
    setNotice(null);
    update((p) => ({ ...initial, settings: p.settings }));
  };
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
    figure: FIGURE_IDS.find((f) => f === state.settings.figure) ?? DEFAULT_FIGURE,
    t,
    loadFailed: phase === "failed",
    retryLoad: () => void load(),
    notice,
    dismissNotice: () => setNotice(null),
    setSettings: (s) =>
      update((p) => ({ ...p, settings: { ...p.settings, ...s } })),
    completeOnboarding: (profile) =>
      change((p) => ({ ...p, profile, plan: nextPlan(p, profile) })),
    deleteHealth: () =>
      change((p) => {
        if (!p.profile?.health) return p;
        const { health, ...profile } = p.profile;
        const plan =
          p.plan && !planBlock(health)
            ? { ...p.plan, hints: planHints(profile) }
            : null;
        return { ...p, profile, plan };
      }),
    saveLevelTest: (r) =>
      change((p) => {
        const profile = p.profile
          ? { ...p.profile, level: r.level }
          : p.profile;
        return {
          ...p,
          levelTests: [r, ...p.levelTests].slice(0, 24),
          profile,
          plan: profile ? nextPlan(p, profile) : p.plan,
        };
      }),
    saveVisionSet: (r) =>
      update((p) => {
        // Gleiche id = korrigierte Zahl desselben Satzes
        const at = p.visionSets.findIndex((x) => x.id === r.id);
        return {
          ...p,
          visionSets:
            at >= 0
              ? p.visionSets.map((x, i) => (i === at ? r : x))
              : [r, ...p.visionSets].slice(0, 300),
        };
      }),
    clearVisionSets: () => update((p) => ({ ...p, visionSets: [] })),
    regeneratePlan: () =>
      change((p) =>
        p.profile ? { ...p, plan: nextPlan(p, p.profile) } : p,
      ),
    swapInPlan: (dayId, from, to) =>
      change((p) =>
        p.plan
          ? {
              ...p,
              plan: {
                ...p.plan,
                days: p.plan.days.map((day) =>
                  day.id === dayId ? swapExercise(day, from, to) : day,
                ),
              },
            }
          : p,
      ),
    finishWorkout: async (d) => {
      const log = draftToLog(d);
      change((p) => ({
        ...p,
        logs: [log, ...p.logs.filter((l) => l.id !== log.id)].sort((a, b) =>
          b.date.localeCompare(a.date),
        ),
      }));
      // Erst wenn das Training sicher gespeichert ist, darf die Zwischensicherung weg
      if (await persist()) await draftStore.set(null);
    },
    addWeight: (kg) =>
      change((p) => ({
        ...p,
        weights: [
          ...p.weights.filter((w) => w.date !== todayKey()),
          { date: todayKey(), kg },
        ].sort((a, b) => a.date.localeCompare(b.date)),
      })),
    addWater: (ml) =>
      update((p) => {
        const { water, days } = addWaterTo(p.water, p.waterDays, ml, todayKey());
        return { ...p, water, waterDays: days };
      }),
    saveFood: (e) =>
      update((p) => ({
        ...p,
        nutrition: { ...p.nutrition, diary: putEntry(p.nutrition.diary, e, todayKey()) },
      })),
    removeFood: (id) =>
      update((p) => ({
        ...p,
        nutrition: { ...p.nutrition, diary: p.nutrition.diary.filter((e) => e.id !== id) },
      })),
    setNutritionGoal: (goal) =>
      update((p) => ({ ...p, nutrition: { ...p.nutrition, goal } })),
    setPhotoConsent: (on) =>
      update((p) => ({
        ...p,
        nutrition: { ...p.nutrition, photoConsentAt: on ? new Date().toISOString() : undefined },
      })),
    setChat: (chat) => update((p) => ({ ...p, chat })),
    saveCheckIn: (c) =>
      update((p) => ({
        ...p,
        checkins: [c, ...p.checkins.filter((x) => x.date !== c.date)].slice(
          0,
          TREND_DAYS,
        ),
        sleep: { ...p.sleep, entries: checkInToQuality(p.sleep.entries, c) },
      })),
    saveSleep: (e) =>
      update((p) => ({
        ...p,
        sleep: {
          consentAt: p.sleep.consentAt ?? new Date().toISOString(),
          entries: putSleep(p.sleep.entries, e, todayKey()),
        },
        checkins: qualityToCheckIns(p.checkins, e),
      })),
    removeSleep: (id) =>
      update((p) => ({
        ...p,
        sleep: { ...p.sleep, entries: p.sleep.entries.filter((e) => e.id !== id) },
      })),
    clearSleep: () => update((p) => ({ ...p, sleep: emptySleep })),
    resetAll: async () => {
      syncPaused.current = true;
      try {
        await syncing.current;
        if (supabase && accountRef.current) {
          await deleteBackup(supabase, accountRef.current.id);
          await supabase.auth.signOut();
        }
        await wipeLocal();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "error";
      } finally {
        syncPaused.current = false;
      }
    },    cloudAvailable: !!supabase,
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
      if (!supabase) return;
      // Letzte Änderungen noch sichern, bevor die Verbindung zum Konto endet
      await syncNow();
      await supabase.auth.signOut();
    },
    deleteAccount: async () => {
      if (!supabase) return "offline";
      syncPaused.current = true;
      try {
        await syncing.current;
        await deleteRemoteAccount(supabase);
        await wipeLocal();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : "error";
      } finally {
        syncPaused.current = false;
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
