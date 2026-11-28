import { isCompleteAirData, normalizeAirData, type AirData } from "./air.ts";
import { AIR_TIMEOUT_MS } from "./constants.ts";
import { airQualityUrl } from "./open-meteo.ts";

function withTimeout(signal: AbortSignal): AbortSignal {
  return AbortSignal.any([signal, AbortSignal.timeout(AIR_TIMEOUT_MS)]);
}

/**
 * Loads the modelled forecast for a location. The browser asks Open-Meteo
 * directly (avoiding shared server IP rate limits) and falls back to the
 * app's own endpoint. A cancelled request never triggers the fallback.
 */
export async function loadAir(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<AirData> {
  try {
    const response = await fetch(airQualityUrl(latitude, longitude), {
      signal: withTimeout(signal),
    });
    if (response.ok) return normalizeAirData(await response.json());
  } catch (error) {
    if (signal.aborted) throw error;
  }
  const query = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
  });
  const response = await fetch(`/api/air?${query}`, {
    signal: withTimeout(signal),
  });
  if (!response.ok)
    throw new Error("Air forecast is unavailable. Try again shortly.");
  const result: unknown = await response.json();
  if (!isCompleteAirData(result))
    throw new Error("Air forecast is incomplete.");
  return result;
}
