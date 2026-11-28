import { z } from "zod";

/** Household and routine details a visitor chooses; stored only in the browser. */
export const profileSchema = z.object({
  city: z.string().min(2).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  household: z.enum(["adults", "children", "older-adults", "mixed"]),
  commute: z.enum(["car", "two-wheeler", "transit", "walk", "home"]),
  oneWayKm: z.number().min(0).max(150),
  departStart: z.number().int().min(0).max(23),
  departEnd: z.number().int().min(0).max(23),
  activity: z.enum(["none", "walk", "run", "cycle"]),
});

export type Profile = z.infer<typeof profileSchema>;

export const defaultProfile: Profile = {
  city: "Delhi",
  latitude: 28.6139,
  longitude: 77.209,
  household: "mixed",
  commute: "car",
  oneWayKm: 8,
  departStart: 8,
  departEnd: 10,
  activity: "walk",
};

/** Query-string coordinates accepted by the server forecast fallback. */
export const coordinateQuerySchema = z.object({
  lat: z
    .string()
    .trim()
    .min(1)
    .pipe(z.coerce.number().finite().min(-90).max(90)),
  lon: z
    .string()
    .trim()
    .min(1)
    .pipe(z.coerce.number().finite().min(-180).max(180)),
});

/**
 * Restores a saved profile, falling back to defaults for missing fields.
 * Returns null when the stored value is absent, malformed or out of range.
 */
export function parseStoredProfile(stored: string | null): Profile | null {
  if (!stored) return null;
  try {
    const parsed = profileSchema.safeParse({
      ...defaultProfile,
      ...JSON.parse(stored),
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
