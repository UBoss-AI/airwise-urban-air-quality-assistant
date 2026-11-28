export type StationReading = {
  station: string;
  city: string;
  pm25: number;
  updatedAt: string;
  distanceKm: number;
};

type City = { slug: string; name: string; latitude: number; longitude: number };
type RecordRow = {
  station: string;
  city: string;
  pollutant: string;
  avg: number | null;
  latitude: number;
  longitude: number;
  updated_at: string;
};

export function distanceKm(
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
) {
  const radians = Math.PI / 180;
  const dLat = (bLat - aLat) * radians;
  const dLon = (bLon - aLon) * radians;
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * radians) *
      Math.cos(bLat * radians) *
      Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function nearestFreshReading(
  records: RecordRow[],
  latitude: number,
  longitude: number,
  now = Date.now(),
): StationReading | null {
  const candidates = records
    .filter(
      (record) =>
        record.pollutant === "PM2.5" &&
        typeof record.avg === "number" &&
        Number.isFinite(record.avg) &&
        record.avg >= 0 &&
        Number.isFinite(record.latitude) &&
        Number.isFinite(record.longitude) &&
        record.latitude >= -90 &&
        record.latitude <= 90 &&
        record.longitude >= -180 &&
        record.longitude <= 180,
    )
    .map((record) => ({
      station: record.station,
      city: record.city,
      pm25: record.avg as number,
      updatedAt: record.updated_at,
      distanceKm: distanceKm(
        latitude,
        longitude,
        record.latitude,
        record.longitude,
      ),
    }))
    .filter((record) => {
      const age = now - new Date(record.updatedAt).getTime();
      return record.distanceKm <= 30 && age >= 0 && age <= 6 * 60 * 60 * 1000;
    });
  return candidates.sort((a, b) => a.distanceKm - b.distanceKm)[0] ?? null;
}

export async function loadNearbyStation(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<StationReading | null> {
  try {
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
    const indexResponse = await fetch(
      "https://snapdata.dev/api/v1/aqi/in/index.json",
      { signal: requestSignal },
    );
    if (!indexResponse.ok) return null;
    const index = (await indexResponse.json()) as { cities?: City[] };
    const nearby = (index.cities ?? [])
      .filter(
        (city) =>
          Number.isFinite(city.latitude) && Number.isFinite(city.longitude),
      )
      .map((city) => ({
        ...city,
        distance: distanceKm(
          latitude,
          longitude,
          city.latitude,
          city.longitude,
        ),
      }))
      .filter((city) => city.distance <= 35)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    if (!nearby.length) return null;
    const responses = await Promise.all(
      nearby.map(async (city) => {
        const response = await fetch(
          `https://snapdata.dev/api/v1/aqi/in/city/${encodeURIComponent(city.slug)}.json`,
          { signal: requestSignal },
        );
        if (!response.ok) return [] as RecordRow[];
        const payload = (await response.json()) as { records?: RecordRow[] };
        return payload.records ?? [];
      }),
    );
    return nearestFreshReading(responses.flat(), latitude, longitude);
  } catch (error) {
    if (signal.aborted) throw error;
    return null;
  }
}
