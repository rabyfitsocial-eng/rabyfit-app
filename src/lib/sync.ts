/**
 * Online-Sicherung über Supabase. Eine Zeile pro Nutzer (Tabelle user_data, siehe Migration 0003).
 * Gesundheitsangaben bleiben nur auf dem Handy und werden vor dem Hochladen entfernt.
 * Regel bei zwei Ständen: der neuere gewinnt (Zeitstempel vom Handy).
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { LevelTestRun } from './levelTest';
import type { CheckIn } from './readiness';
import type { Plan, Profile, WeightEntry, WorkoutLog } from './types';

export type SyncedData = {
  profile: Profile | null;
  plan: Plan | null;
  logs: WorkoutLog[];
  weights: WeightEntry[];
  checkins: CheckIn[];
  levelTests: LevelTestRun[];
};

/** Was hochgeladen wird: alles außer den Gesundheitsangaben */
export function toRemote(d: SyncedData): SyncedData {
  if (!d.profile?.health) return d;
  const { health: _local, ...profile } = d.profile;
  return { ...d, profile };
}

/** Nach dem Herunterladen die lokalen Gesundheitsangaben wieder einsetzen */
export function mergeHealth(remote: SyncedData, localProfile: Profile | null): SyncedData {
  if (!remote.profile || !localProfile?.health) return remote;
  return { ...remote, profile: { ...remote.profile, health: localProfile.health } };
}

/** Entscheidet, welcher Stand gilt */
export function pickNewer(localAt: string | undefined, remoteAt: string | undefined): 'local' | 'remote' {
  if (!remoteAt) return 'local';
  if (!localAt) return 'remote';
  return new Date(remoteAt).getTime() > new Date(localAt).getTime() ? 'remote' : 'local';
}

export async function download(sb: SupabaseClient, userId: string) {
  const { data, error } = await sb.from('user_data').select('data, client_updated_at').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? { data: data.data as SyncedData, at: data.client_updated_at as string } : null;
}

export async function upload(sb: SupabaseClient, userId: string, d: SyncedData, at: string) {
  const { error } = await sb
    .from('user_data')
    .upsert({ user_id: userId, data: toRemote(d), client_updated_at: at }, { onConflict: 'user_id' });
  if (error) throw error;
}

export async function deleteAccount(sb: SupabaseClient) {
  const { error } = await sb.rpc('delete_my_account');
  if (error) throw error;
  await sb.auth.signOut();
}
