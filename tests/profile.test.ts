import { afterEach, describe, expect, test, vi } from "vitest";
import { PROFILE_STORAGE_KEY } from "../lib/constants.ts";
import { defaultProfile, parseStoredProfile } from "../lib/profile.ts";
import {
  readStoredProfile,
  subscribeToProfile,
  writeStoredProfile,
} from "../lib/profile-store.ts";

describe("parseStoredProfile", () => {
  test("returns null when nothing is stored", () => {
    expect(parseStoredProfile(null)).toBeNull();
    expect(parseStoredProfile("")).toBeNull();
  });

  test("rejects malformed JSON instead of throwing", () => {
    expect(parseStoredProfile("{not json")).toBeNull();
  });

  test("rejects tampered values that fail validation", () => {
    expect(parseStoredProfile(JSON.stringify({ latitude: 999 }))).toBeNull();
    expect(
      parseStoredProfile(JSON.stringify({ commute: "rocket" })),
    ).toBeNull();
  });

  test("fills fields missing from an older saved profile with defaults", () => {
    const restored = parseStoredProfile(JSON.stringify({ city: "Mumbai" }));
    expect(restored).toEqual({ ...defaultProfile, city: "Mumbai" });
  });
});

describe("profile store", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubStorage(overrides: Partial<Storage> = {}) {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      ...overrides,
    });
    return data;
  }

  test("writes to localStorage and notifies subscribers", () => {
    const data = stubStorage();
    const listener = vi.fn();
    const unsubscribe = subscribeToProfile(listener);
    writeStoredProfile('{"city":"Pune"}');
    expect(data.get(PROFILE_STORAGE_KEY)).toBe('{"city":"Pune"}');
    expect(readStoredProfile()).toBe('{"city":"Pune"}');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    writeStoredProfile("{}");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("keeps working in memory when storage is blocked", () => {
    stubStorage({
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    writeStoredProfile('{"city":"Noida"}');
    expect(readStoredProfile()).toBe('{"city":"Noida"}');
  });
});
