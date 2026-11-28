import { INDIA_TIME_ZONE } from "./constants.ts";

const AIR_QUALITY_ENDPOINT =
  "https://air-quality-api.open-meteo.com/v1/air-quality";
const GEOCODING_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";

/** Builds the Open-Meteo forecast request used by browser and server. */
export function airQualityUrl(latitude: number, longitude: number): URL {
  const url = new URL(AIR_QUALITY_ENDPOINT);
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "us_aqi,pm2_5",
    hourly: "us_aqi,pm2_5",
    forecast_days: "2",
    timezone: INDIA_TIME_ZONE,
  }).toString();
  return url;
}

/** Builds the Open-Meteo place search request. */
export function geocodingUrl(name: string, count: number): URL {
  const url = new URL(GEOCODING_ENDPOINT);
  url.search = new URLSearchParams({
    name,
    count: String(count),
    language: "en",
    format: "json",
  }).toString();
  return url;
}
