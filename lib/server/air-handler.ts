import { normalizeAirData } from "../air.ts";
import { AIR_TIMEOUT_MS } from "../constants.ts";
import { airQualityUrl } from "../open-meteo.ts";
import { coordinateQuerySchema } from "../profile.ts";
import { json, upstreamInit } from "./http.ts";

const FORECAST_REVALIDATE_SECONDS = 900;
const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=300, stale-while-revalidate=900",
};

/**
 * Handles GET /api/air, the server fallback for the modelled forecast.
 * Coordinates are validated and incomplete provider data is rejected.
 */
export async function handleAirRequest(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const parsed = coordinateQuerySchema.safeParse({
    lat: params.get("lat"),
    lon: params.get("lon"),
  });
  if (!parsed.success) return json({ error: "Choose a valid location." }, 400);
  try {
    const response = await fetchImpl(
      airQualityUrl(parsed.data.lat, parsed.data.lon),
      upstreamInit(AIR_TIMEOUT_MS, FORECAST_REVALIDATE_SECONDS),
    );
    if (!response.ok)
      throw new Error(`Air provider returned ${response.status}`);
    return json(normalizeAirData(await response.json()), 200, CACHE_HEADERS);
  } catch (error) {
    console.error("Air provider request failed: " + String(error));
    return json(
      { error: "Live air data is unavailable. Try again shortly." },
      502,
    );
  }
}
