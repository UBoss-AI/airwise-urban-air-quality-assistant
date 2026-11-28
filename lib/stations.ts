import {
  MAX_STATION_AGE_MS,
  MAX_STATION_CITIES,
  MAX_STATION_CITY_DISTANCE_KM,
  MAX_STATION_DISTANCE_KM,
  STATION_TIMEOUT_MS,
} from "./constants.ts";

const STATION_API = "https://snapdata.dev/api/v1/aqi/in";
const EARTH_RADIUS_KM = 6371;
const PM25_POLLUTANT = "PM2.5";

/** A measured PM2.5 concentration from a CPCB monitoring station. */
export type StationReading = {
  station: string;
  city: string;
  pm25: number;
  updatedAt: string;
  distanceKm: number;
};

type City = { slug: string; name: string; latitude: number; longitude: number };
export type StationRecord = {
  station: string;
  city: string;
  pollutant: string;
  avg: number | null;
  latitude: number;
  longitude: number;
  updated_at: string;
};

/** Great-circle (haversine) distance between two coordinates in km. */
export function distanceKm(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
): number {
  const radians = Math.PI / 180;
  const dLat = (bLat - aLat) * radians;
  const dLon = (bLon - aLon) * radians;
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * radians) *
      Math.cos(bLat * radians) *
      Math.sin(dLon / 2) ** 2;
  return (
    EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
  );
}

function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

function isUsablePm25Record(record: StationRecord): boolean {
  return (
    record.pollutant === PM25_POLLUTANT &&
    typeof record.avg === "number" &&
    Number.isFinite(record.avg) &&
    record.avg >= 0 &&
    isValidCoordinate(record.latitude, record.longitude)
  );
}

/**
 * Selects the closest PM2.5 station that is near enough and recent enough to
 * describe the selected location. Returns null when none qualifies, so stale
 * or distant readings are never presented as current.
 */
export function nearestFreshReading(
  records: StationRecord[],
  latitude: number,
  longitude: number,
  now = Date.now(),
): StationReading | null {
  let nearest: StationReading | null = null;
  for (const record of records) {
    if (!isUsablePm25Record(record)) continue;
    const age = now - new Date(record.updated_at).getTime();
    if (!(age >= 0 && age <= MAX_STATION_AGE_MS)) continue;
    const distance = distanceKm(
      latitude,
      longitude,
      record.latitude,
      record.longitude,
    );
    if (distance > MAX_STATION_DISTANCE_KM) continue;
    if (!nearest || distance < nearest.distanceKm)
      nearest = {
        station: record.station,
        city: record.city,
        pm25: record.avg as number,
        updatedAt: record.updated_at,
        distanceKm: distance,
      };
  }
  return nearest;
}

/** Returns the closest city feeds worth querying for a location. */
export function nearbyCities(
  cities: City[],
  latitude: number,
  longitude: number,
): City[] {
  return cities
    .filter((city) => isValidCoordinate(city.latitude, city.longitude))
    .map((city) => ({
      city,
      distance: distanceKm(latitude, longitude, city.latitude, city.longitude),
    }))
    .filter((entry) => entry.distance <= MAX_STATION_CITY_DISTANCE_KM)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, MAX_STATION_CITIES)
    .map((entry) => entry.city);
}

async function fetchCityRecords(
  city: City,
  signal: AbortSignal,
): Promise<StationRecord[]> {
  const response = await fetch(
    `${STATION_API}/city/${encodeURIComponent(city.slug)}.json`,
    { signal },
  );
  if (!response.ok) return [];
  const payload = (await response.json()) as { records?: StationRecord[] };
  return Array.isArray(payload.records) ? payload.records : [];
}

/**
 * Loads the nearest recent CPCB PM2.5 reading for a location. Provider
 * failures resolve to null (the forecast still works); a cancelled request
 * rethrows so a previous location's data is never applied.
 */
export async function loadNearbyStation(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<StationReading | null> {
  try {
    const requestSignal = AbortSignal.any([
      signal,
      AbortSignal.timeout(STATION_TIMEOUT_MS),
    ]);
    const indexResponse = await fetch(`${STATION_API}/index.json`, {
      signal: requestSignal,
    });
    if (!indexResponse.ok) return null;
    const index = (await indexResponse.json()) as { cities?: City[] };
    const cities = nearbyCities(index.cities ?? [], latitude, longitude);
    if (!cities.length) return null;
    const records = await Promise.all(
      cities.map((city) => fetchCityRecords(city, requestSignal)),
    );
    return nearestFreshReading(records.flat(), latitude, longitude);
  } catch (error) {
    if (signal.aborted) throw error;
    return null;
  }
}
