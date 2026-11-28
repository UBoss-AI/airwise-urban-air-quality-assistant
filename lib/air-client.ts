import { normalizeAirData, type AirData } from "./air.ts";

export async function loadAir(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<AirData> {
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "us_aqi,pm2_5",
    hourly: "us_aqi,pm2_5",
    forecast_days: "2",
    timezone: "Asia/Kolkata",
  }).toString();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    });
    if (response.ok) return normalizeAirData(await response.json());
  } catch (error) {
    if (signal.aborted) throw error;
  }
  const response = await fetch(`/api/air?lat=${latitude}&lon=${longitude}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
  });
  if (!response.ok)
    throw new Error("Air forecast is unavailable. Try again shortly.");
  const result = (await response.json()) as AirData;
  if (
    !Number.isFinite(result.aqi) ||
    !Number.isFinite(result.pm25) ||
    !Array.isArray(result.hours)
  )
    throw new Error("Air forecast is incomplete.");
  return result;
}
