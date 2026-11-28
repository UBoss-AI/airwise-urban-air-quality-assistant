"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  defaultProfile,
  parseStoredProfile,
  type Profile,
} from "@/lib/profile";
import {
  readStoredProfile,
  subscribeToProfile,
  writeStoredProfile,
} from "@/lib/profile-store";

const serverSnapshot = () => null;

/**
 * The visitor's preferences, persisted in their own browser only. Reading
 * through `useSyncExternalStore` keeps server and client renders consistent
 * and validates whatever was stored before it is used.
 */
export function useProfile() {
  const stored = useSyncExternalStore(
    subscribeToProfile,
    readStoredProfile,
    serverSnapshot,
  );
  const profile = useMemo(
    () => parseStoredProfile(stored) ?? defaultProfile,
    [stored],
  );

  const save = useCallback((changes: Partial<Profile>) => {
    const current = parseStoredProfile(readStoredProfile()) ?? defaultProfile;
    writeStoredProfile(JSON.stringify({ ...current, ...changes }));
  }, []);

  const updateProfile = useCallback(
    <K extends keyof Profile>(key: K, value: Profile[K]) =>
      save({ [key]: value } as Partial<Profile>),
    [save],
  );

  const setLocation = useCallback(
    (city: string, latitude: number, longitude: number) =>
      save({ city, latitude, longitude }),
    [save],
  );

  return { profile, updateProfile, setLocation };
}
