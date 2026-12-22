/**
 * Online-Sicherung über Supabase. Eine Zeile pro Nutzer (Tabelle user_data, siehe Migration 0003).
 * Gesundheitsangaben bleiben nur auf dem Handy und werden vor dem Hochladen entfernt.
 * Zwei Stände werden zusammengeführt (reconcile): kein Training geht verloren.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { LevelTestRun } from "./levelTest";
import { safePlan } from "./planGenerator";
import type { CheckIn } from "./readiness";
import type { Plan, Profile, WeightEntry, WorkoutLog } from "./types";

export type SyncedData = {
  profile: Profile | null;
  plan: Plan | null;
  logs: WorkoutLog[];
  weights: WeightEntry[];
  checkins: CheckIn[];
  levelTests: LevelTestRun[];
};

/**
 * Was hochgeladen wird. Bleibt nur auf dem Handy:
 * - Gesundheitsangaben (profile.health)
 * - Plan-Hinweise (können auf Verletzungen hinweisen, z. B. „Knie-Übungen weggelassen“)
 * - ausgelassene Level-Tests (gleicher Grund)
 * - Tagesform (Schlaf, Muskelgefühl, Belastung)
 */
export function toRemote(d: SyncedData): SyncedData {
  let profile = d.profile;
  if (profile?.health) {
    const { health: _local, ...rest } = profile;
    profile = rest;
  }
  return {
    ...d,
    profile,
    plan: d.plan ? { ...d.plan, hints: [] } : d.plan,
    levelTests: d.levelTests.map((r) => ({ ...r, skipped: [] })),
    checkins: [],
  };
}

/** Nach dem Herunterladen die Angaben, die nur auf dem Handy liegen, wieder einsetzen */
export function mergeLocal(remote: SyncedData, local: SyncedData): SyncedData {
  const profile =
    remote.profile && local.profile?.health
      ? { ...remote.profile, health: local.profile.health }
      : remote.profile;
  const plan =
    remote.plan && local.plan && local.plan.createdAt === remote.plan.createdAt
      ? { ...remote.plan, hints: local.plan.hints }
      : remote.plan;
  const skippedByDate = new Map(
    local.levelTests.map((r) => [r.date, r.skipped]),
  );
  const levelTests = remote.levelTests.map((r) => ({
    ...r,
    skipped: skippedByDate.get(r.date) ?? r.skipped,
  }));
  return { ...remote, profile, plan, levelTests, checkins: local.checkins };
}

/** Kompatibel zu früher: nur die Gesundheitsangaben zurücksetzen */
export function mergeHealth(
  remote: SyncedData,
  localProfile: Profile | null,
): SyncedData {
  if (!remote.profile || !localProfile?.health) return remote;
  return {
    ...remote,
    profile: { ...remote.profile, health: localProfile.health },
  };
}

/**
 * Gehören die Daten auf dem Handy zu einem anderen Konto? Dann dürfen sie nicht in das neue Konto
 * hochgeladen werden (zwei Personen auf einem Handy).
 */
export function belongsToOther(ownerId: string | undefined, accountId: string) {
  return !!ownerId && ownerId !== accountId;
}

/** Entscheidet, welcher Stand gilt */
export function pickNewer(
  localAt: string | undefined,
  remoteAt: string | undefined,
): "local" | "remote" {
  if (!remoteAt) return "local";
  if (!localAt) return "remote";
  return new Date(remoteAt).getTime() > new Date(localAt).getTime()
    ? "remote"
    : "local";
}

type Remote = { data: SyncedData; at: string } | null;

const byDate = <T extends { date: string }>(older: T[], newer: T[]) => [
  ...new Map([...older, ...newer].map((x) => [x.date, x])).values(),
];

/** Zeitstempel, der immer nach dem vorigen liegt (auch wenn die Uhr des Handys nachgeht) */
export function nextStamp(prev?: string, now = Date.now()) {
  const before = prev ? new Date(prev).getTime() : 0;
  return new Date(
    Math.max(now, Number.isFinite(before) ? before + 1 : 0),
  ).toISOString();
}

/**
 * Führt Handy und Online-Sicherung zusammen, ohne Einträge zu verlieren:
 * - Trainings, Gewicht und Level-Tests werden einzeln vereinigt.
 * - Profil und Plan kommen als Paar vom neueren Stand.
 * - Neues Handy (noch nie mit diesem Konto abgeglichen): Profil und Plan aus der Sicherung gelten,
 *   auch wenn der Fragebogen gerade erst ausgefüllt wurde.
 * - Gesundheitsangaben, Hinweise und Tagesform bleiben vom Handy.
 */
export function reconcile(
  local: SyncedData,
  localAt: string | undefined,
  remote: Remote,
  everSynced: boolean,
): { data: SyncedData; at: string } {
  if (!remote) return { data: local, at: localAt ?? nextStamp() };
  const r: SyncedData = {
    profile: remote.data.profile ?? null,
    plan: remote.data.plan ?? null,
    logs: remote.data.logs ?? [],
    weights: remote.data.weights ?? [],
    checkins: [],
    levelTests: remote.data.levelTests ?? [],
  };
  const newer = pickNewer(localAt, remote.at);
  const base = !r.profile
    ? "local"
    : !local.profile || !everSynced
      ? "remote"
      : newer;
  const back = mergeLocal(r, local);
  const [older, latest] = newer === "local" ? [back, local] : [local, back];
  const logs = [
    ...new Map([...older.logs, ...latest.logs].map((l) => [l.id, l])).values(),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const picked = base === "local" ? local : back;
  return {
    data: {
      profile: picked.profile,
      plan: safePlan(picked.plan, picked.profile),
      logs,
      weights: byDate(older.weights, latest.weights).sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
      checkins: local.checkins,
      levelTests: byDate(older.levelTests, latest.levelTests)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 24),
    },
    at:
      newer === "local" && localAt
        ? localAt
        : (remote.at ?? localAt ?? nextStamp()),
  };
}
export async function download(sb: SupabaseClient, userId: string) {
  const { data, error } = await sb
    .from("user_data")
    .select("data, client_updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data
    ? { data: data.data as SyncedData, at: data.client_updated_at as string }
    : null;
}

export async function upload(
  sb: SupabaseClient,
  userId: string,
  d: SyncedData,
  at: string,
) {
  const { error } = await sb
    .from("user_data")
    .upsert(
      { user_id: userId, data: toRemote(d), client_updated_at: at },
      { onConflict: "user_id" },
    );
  if (error) throw error;
}

/** Löscht nur die Online-Sicherung, das Konto bleibt bestehen */
export async function deleteBackup(sb: SupabaseClient, userId: string) {
  const { error } = await sb.from("user_data").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function deleteAccount(sb: SupabaseClient) {
  const { error } = await sb.rpc("delete_my_account");
  if (error) throw error;
  await sb.auth.signOut();
}
