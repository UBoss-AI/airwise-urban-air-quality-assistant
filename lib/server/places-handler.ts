import { z } from "zod";
import {
  GEOCODING_TIMEOUT_MS,
  MAX_PLACE_QUERY_LENGTH,
  MAX_PLACE_RESULTS,
  MIN_PLACE_QUERY_LENGTH,
} from "../constants.ts";
import { geocodingUrl } from "../open-meteo.ts";
import type { Place } from "../places.ts";
import type { RateLimiter } from "../rate-limit.ts";
import { json, upstreamInit, visitorKey } from "./http.ts";

const PLACES_REVALIDATE_SECONDS = 3600;
const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
};

const placeQuerySchema = z
  .string()
  .trim()
  .min(MIN_PLACE_QUERY_LENGTH)
  .max(MAX_PLACE_QUERY_LENGTH);

/** Only well-formed provider results reach the browser. */
const geocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        admin1: z.string().optional(),
        country: z.string().optional(),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      }),
    )
    .optional(),
});

/**
 * Handles GET /api/places: validates the search text, proxies Open-Meteo
 * geocoding and returns a minimal, validated list of places.
 */
export async function handlePlacesRequest(
  request: Request,
  rateLimiter: RateLimiter,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const query = placeQuerySchema.safeParse(
    new URL(request.url).searchParams.get("name") ?? "",
  );
  if (!query.success) return json({ places: [] });
  if (!rateLimiter.check(visitorKey(request)))
    return json(
      { places: [], error: "Too many searches. Please wait a moment." },
      429,
    );
  try {
    const response = await fetchImpl(
      geocodingUrl(query.data, MAX_PLACE_RESULTS),
      upstreamInit(GEOCODING_TIMEOUT_MS, PLACES_REVALIDATE_SECONDS),
    );
    if (!response.ok) throw new Error(`Geocoding returned ${response.status}`);
    const data = geocodingResponseSchema.parse(await response.json());
    const places: Place[] = (data.results ?? []).map((place) => ({
      id: place.id,
      name: place.name,
      region: [place.admin1, place.country].filter(Boolean).join(", "),
      latitude: place.latitude,
      longitude: place.longitude,
    }));
    return json({ places }, 200, CACHE_HEADERS);
  } catch (error) {
    console.error("Geocoding request failed: " + String(error));
    return json({ places: [], error: "Location search is unavailable." }, 502);
  }
}
