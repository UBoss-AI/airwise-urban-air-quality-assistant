import { INDIA_TIME_ZONE, INDIA_UTC_OFFSET } from "./constants.ts";

export type AirHour = { time: string; aqi: number; pm25: number };
export type AirData = {
  aqi: number;
  pm25: number;
  observedAt: string;
  hours: AirHour[];
  source: string;
};
export type AqiTone = "good" | "moderate" | "poor" | "severe";
export type AqiLevel = { label: string; tone: AqiTone; note: string };

type OpenMeteoAir = {
  current?: { us_aqi?: number | null; pm2_5?: number | null; time?: string };
  hourly?: {
    time?: string[];
    us_aqi?: (number | null)[];
    pm2_5?: (number | null)[];
  };
};

export const MODEL_SOURCE_LABEL = "Open-Meteo / CAMS forecast model · US AQI";

/** A provider value is usable only when it is a real, non-negative number. */
function validReading(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function withIndiaOffset(localTime: string | undefined): string {
  return `${localTime}${INDIA_UTC_OFFSET}`;
}

/**
 * Converts an Open-Meteo payload into the app's forecast shape.
 * Missing or null values are rejected instead of being shown as clean air.
 */
export function normalizeAirData(data: OpenMeteoAir): AirData {
  const times = data.hourly?.time ?? [];
  const aqiValues = data.hourly?.us_aqi ?? [];
  const pm25Values = data.hourly?.pm2_5 ?? [];
  const count = Math.min(times.length, aqiValues.length, pm25Values.length);
  const hours = Array.from({ length: count }, (_, index) => ({
    time: withIndiaOffset(times[index]),
    aqi: aqiValues[index],
    pm25: pm25Values[index],
  })).filter(
    (hour): hour is AirHour =>
      validReading(hour.aqi) &&
      validReading(hour.pm25) &&
      Number.isFinite(Date.parse(hour.time)),
  );
  const current = data.current;
  const observedAt = withIndiaOffset(current?.time);
  if (
    !validReading(current?.us_aqi) ||
    !validReading(current?.pm2_5) ||
    !hours.length ||
    !current?.time ||
    !Number.isFinite(Date.parse(observedAt))
  ) {
    throw new Error("Air provider returned incomplete data");
  }
  return {
    aqi: current.us_aqi,
    pm25: current.pm2_5,
    observedAt,
    hours,
    source: MODEL_SOURCE_LABEL,
  };
}

/** Checks the minimum shape of a forecast returned by the server fallback. */
export function isCompleteAirData(value: unknown): value is AirData {
  const data = value as Partial<AirData> | null;
  return (
    typeof data === "object" &&
    data !== null &&
    validReading(data.aqi) &&
    validReading(data.pm25) &&
    Array.isArray(data.hours)
  );
}

/** Returns up to `limit` forecast hours that have not yet passed. */
export function upcomingHours(
  hours: AirHour[],
  now: number,
  limit: number,
): AirHour[] {
  return hours
    .filter((hour) => new Date(hour.time).getTime() >= now)
    .slice(0, limit);
}

/** US AQI categories, ordered by their inclusive upper bound. */
const AQI_LEVELS: readonly (AqiLevel & { max: number })[] = [
  {
    max: 50,
    label: "Good",
    tone: "good",
    note: "Air pollution is relatively low.",
  },
  {
    max: 100,
    label: "Moderate",
    tone: "moderate",
    note: "Sensitive people may need to reduce prolonged outdoor effort.",
  },
  {
    max: 150,
    label: "Unhealthy for sensitive groups",
    tone: "poor",
    note: "Children and older adults should reduce prolonged outdoor effort.",
  },
  {
    max: 200,
    label: "Unhealthy",
    tone: "poor",
    note: "Reduce outdoor exertion and limit exposure.",
  },
  {
    max: 300,
    label: "Very unhealthy",
    tone: "severe",
    note: "Avoid prolonged outdoor exertion.",
  },
  {
    max: Number.POSITIVE_INFINITY,
    label: "Hazardous",
    tone: "severe",
    note: "Stay indoors where possible and reduce exposure.",
  },
];

/** Returns the US AQI category for a modelled AQI value. */
export function aqiLevel(aqi: number): AqiLevel {
  const { label, tone, note } =
    AQI_LEVELS.find((level) => aqi <= level.max) ??
    AQI_LEVELS[AQI_LEVELS.length - 1];
  return { label, tone, note };
}

/**
 * Maps a US AQI value to a 0-98% position on the scale bar. Each of the first
 * four 50-point bands takes 20% of the track; higher bands are compressed.
 */
export function aqiPosition(aqi: number): number {
  if (aqi <= 200) return aqi * 0.4;
  if (aqi <= 300) return 80 + (aqi - 200) * 0.15;
  return Math.min(98, 95 + (aqi - 300) * 0.015);
}

const hourFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  hour12: true,
  timeZone: INDIA_TIME_ZONE,
});

const hourOfDayFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  hourCycle: "h23",
  timeZone: INDIA_TIME_ZONE,
});

/** Formats an ISO timestamp as an India-time hour such as "9 am". */
export function formatHour(iso: string): string {
  return hourFormatter.format(new Date(iso));
}

/** Returns the 0-23 India-time hour for a date. */
export function indiaHourOfDay(date: Date): number {
  return Number(hourOfDayFormatter.format(date));
}
