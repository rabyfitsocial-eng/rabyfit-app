/** Verbindet die testbaren Speicher-Regeln (src/lib/persistence.ts) mit dem Handy. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { STORAGE_KEY } from "@/config/brand";
import { createStateStore, type KV } from "@/lib/persistence";
import type { Plan, Profile } from "@/lib/types";
import { createOnboardingStore } from "@/lib/onboardingDraft";
import { createDraftStore } from "@/lib/workoutDraft";

const options: SecureStore.SecureStoreOptions = {
  // Nur auf diesem Handy lesbar, wandert nicht in Backups
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const secure: KV | null =
  Platform.OS === "web"
    ? null
    : {
        getItem: (k) => SecureStore.getItemAsync(k, options),
        setItem: (k, v) => SecureStore.setItemAsync(k, v, options),
        removeItem: (k) => SecureStore.deleteItemAsync(k, options),
      };

export const stateStoreFor = <
  S extends { profile: Profile | null; plan: Plan | null },
>() => createStateStore<S>({ key: STORAGE_KEY, kv: AsyncStorage, secure });

export const draftStore = createDraftStore(
  AsyncStorage,
  `${STORAGE_KEY}.workout`,
);

export const onboardingStore = createOnboardingStore(
  AsyncStorage,
  `${STORAGE_KEY}.onboarding`,
);

export const useWorkoutDraft = () =>
  useSyncExternalStore(draftStore.subscribe, draftStore.get, draftStore.get);
