/**
 * Speichern und Laden der App-Daten auf dem Handy, ohne React und ohne Handy testbar.
 *
 * Regeln:
 * - Ein Lesefehler darf nie dazu führen, dass leere Daten über die echten geschrieben werden.
 * - Vor jedem Start gibt es eine Kopie des letzten guten Stands.
 * - Gesundheitsangaben liegen getrennt im verschlüsselten Speicher des Handys (SecureStore).
 */
import type { HealthCheck } from "./health";
import type { Plan, Profile } from "./types";

export type KV = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

type Base = { profile: Profile | null; plan: Plan | null };

/** So liegt der Stand im normalen Speicher: ohne Gesundheitsangaben, mit Merker, dass es welche gibt */
type Stored<S> = Partial<S> & { healthStored?: boolean };

export type LoadResult<S> =
  | { status: "empty" }
  | {
      status: "ok";
      data: Partial<S>;
      /** Hauptspeicher war beschädigt, geladen wurde die Kopie */
      recovered: boolean;
      /** Es gab Gesundheitsangaben, sie sind aber nicht mehr lesbar */
      healthMissing: boolean;
    }
  /** Beschädigt und keine Kopie vorhanden. Der beschädigte Inhalt bleibt unter key.broken erhalten. */
  | { status: "broken" };

export function parseState<S>(raw: string): Stored<S> | null {
  try {
    const x: unknown = JSON.parse(raw);
    if (!x || typeof x !== "object" || Array.isArray(x)) return null;
    const logs = (x as { logs?: unknown }).logs;
    if (logs !== undefined && !Array.isArray(logs)) return null;
    return x as Stored<S>;
  } catch {
    return null;
  }
}

async function retry<T>(
  fn: () => Promise<T>,
  tries: number,
  waitMs: number,
): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, waitMs * i));
    }
  }
}

export function createStateStore<S extends Base>(opts: {
  key: string;
  kv: KV;
  /** Verschlüsselter Speicher. Null (Web-Vorschau): Gesundheitsangaben bleiben im normalen Speicher. */
  secure: KV | null;
  retryWaitMs?: number;
}) {
  const { key, kv, secure, retryWaitMs = 150 } = opts;
  const backupKey = `${key}.backup`;
  const brokenKey = `${key}.broken`;
  const healthKey = `${key}.health`;
  let savedHealth: string | null | undefined; // undefined = noch unbekannt

  /** Teilt den Stand auf. Klappt das verschlüsselte Speichern nicht, bleiben die Angaben im normalen Speicher. */
  async function serialize(state: S): Promise<string> {
    const health = state.profile?.health;
    let inSecure = false;
    if (secure) {
      const next = health ? JSON.stringify(health) : null;
      try {
        if (next !== savedHealth) {
          if (next) await secure.setItem(healthKey, next);
          else await secure.removeItem(healthKey);
          savedHealth = next;
        }
        inSecure = next !== null;
      } catch {
        savedHealth = undefined;
      }
    }
    // Plan-Hinweise lassen auf Verletzungen schließen und werden beim Laden neu berechnet
    const out: Record<string, unknown> = {
      ...state,
      plan: state.plan ? { ...state.plan, hints: [] } : null,
    };
    if (inSecure && state.profile) {
      const { health: _secret, ...profile } = state.profile;
      out.profile = profile;
      out.healthStored = true;
    } else delete out.healthStored;
    return JSON.stringify(out);
  }

  /** Wirft, wenn das Handy den Speicher gerade nicht lesen kann. Dann darf nichts gespeichert werden. */
  async function load(): Promise<LoadResult<S>> {
    const read = (k: string) => retry(() => kv.getItem(k), 3, retryWaitMs);
    const raw = await read(key);
    let data = raw === null ? null : parseState<S>(raw);
    let recovered = false;
    if (!data) {
      const backup = await read(backupKey);
      const fromBackup = backup === null ? null : parseState<S>(backup);
      if (raw !== null) await kv.setItem(brokenKey, raw);
      if (fromBackup) {
        data = fromBackup;
        recovered = true;
      } else if (raw !== null) return { status: "broken" };
      else {
        // Neuinstallation: auf dem iPhone überlebt der Schlüsselbund das Löschen der App
        if (secure) await secure.removeItem(healthKey).catch(() => undefined);
        savedHealth = null;
        return { status: "empty" };
      }
    }
    const { healthStored, ...rest } = data as Stored<Base> & Partial<S>;
    let health: HealthCheck | undefined = rest.profile?.health;
    let healthMissing = false;
    if (healthStored && secure) {
      const secret = await retry(
        () => secure.getItem(healthKey),
        3,
        retryWaitMs,
      );
      const parsed = secret
        ? parseState<Record<string, unknown>>(secret)
        : null;
      if (parsed) {
        health = parsed as unknown as HealthCheck;
        savedHealth = secret;
      } else healthMissing = true;
    }
    const out = rest as unknown as Partial<S>;
    if (rest.profile)
      out.profile = {
        ...rest.profile,
        ...(health ? { health } : {}),
      } as S["profile"];
    return { status: "ok", data: out, recovered, healthMissing };
  }

  // Schreibvorgänge laufen nacheinander. Wartet schon ein Stand, zählt nur der neueste.
  let waiting: S | null = null;
  let running: Promise<void> | null = null;
  function save(state: S): Promise<void> {
    waiting = state;
    running ??= (async () => {
      try {
        while (waiting) {
          const next = waiting;
          waiting = null;
          await kv.setItem(key, await serialize(next));
        }
      } finally {
        running = null;
      }
    })();
    return running;
  }

  /** Kopie des letzten guten Stands, nur mit Profil (ein leerer Stand soll keine gute Kopie ersetzen) */
  async function backup(state: S) {
    if (state.profile) await kv.setItem(backupKey, await serialize(state));
  }

  /** Alles löschen, auch Kopien und verschlüsselte Angaben */
  async function wipe() {
    waiting = null;
    await running?.catch(() => undefined);
    await kv.removeItem(key);
    await kv.removeItem(backupKey);
    await kv.removeItem(brokenKey);
    if (secure) await secure.removeItem(healthKey);
    savedHealth = null;
  }

  return { load, save, backup, wipe };
}
