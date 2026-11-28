import { PROFILE_STORAGE_KEY } from "./constants.ts";

/**
 * Minimal external store for the saved profile JSON. localStorage is used
 * when available; browsers that block it fall back to memory for the session.
 */
const listeners = new Set<() => void>();
let memoryValue: string | null = null;

export function readStoredProfile(): string | null {
  try {
    return localStorage.getItem(PROFILE_STORAGE_KEY) ?? memoryValue;
  } catch {
    return memoryValue;
  }
}

export function writeStoredProfile(value: string): void {
  memoryValue = value;
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, value);
  } catch {
    /* Storage is optional; the in-memory copy keeps the session working. */
  }
  for (const listener of listeners) listener();
}

/** Subscribes to changes from this tab and from other tabs. */
export function subscribeToProfile(listener: () => void): () => void {
  listeners.add(listener);
  globalThis.addEventListener?.("storage", listener);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener?.("storage", listener);
  };
}
