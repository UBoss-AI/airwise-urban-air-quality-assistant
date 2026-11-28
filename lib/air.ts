import { z } from "zod";
import type { StationReading } from "./stations";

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

export type Profile = z.infer<typeof profileSchema>;
export type AirHour = { time: string; aqi: number; pm25: number };
export type AirData = {
  aqi: number;
  pm25: number;
  observedAt: string;
  hours: AirHour[];
  source: string;
};

type OpenMeteoAir = {
  current?: { us_aqi?: number | null; pm2_5?: number | null; time?: string };
  hourly?: {
    time?: string[];
    us_aqi?: (number | null)[];
    pm2_5?: (number | null)[];
  };
};

function validReading(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function normalizeAirData(data: OpenMeteoAir): AirData {
  const times = data.hourly?.time ?? [];
  const aqiValues = data.hourly?.us_aqi ?? [];
  const pm25Values = data.hourly?.pm2_5 ?? [];
  const count = Math.min(times.length, aqiValues.length, pm25Values.length);
  const hours = Array.from({ length: count }, (_, index) => ({
    time: `${times[index]}+05:30`,
    aqi: aqiValues[index],
    pm25: pm25Values[index],
  })).filter(
    (hour): hour is AirHour =>
      validReading(hour.aqi) &&
      validReading(hour.pm25) &&
      Number.isFinite(Date.parse(hour.time)),
  );
  const result: AirData = {
    aqi: data.current?.us_aqi as number,
    pm25: data.current?.pm2_5 as number,
    observedAt: `${data.current?.time}+05:30`,
    hours,
    source: "Open-Meteo / CAMS forecast model · US AQI",
  };
  if (
    !validReading(data.current?.us_aqi) ||
    !validReading(data.current?.pm2_5) ||
    !hours.length ||
    !data.current?.time ||
    !Number.isFinite(Date.parse(result.observedAt))
  ) {
    throw new Error("Air provider returned incomplete data");
  }
  return result;
}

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

export function aqiLevel(aqi: number) {
  if (aqi <= 50)
    return {
      label: "Good",
      tone: "good",
      note: "Air pollution is relatively low.",
    };
  if (aqi <= 100)
    return {
      label: "Moderate",
      tone: "moderate",
      note: "Sensitive people may need to reduce prolonged outdoor effort.",
    };
  if (aqi <= 150)
    return {
      label: "Unhealthy for sensitive groups",
      tone: "poor",
      note: "Children and older adults should reduce prolonged outdoor effort.",
    };
  if (aqi <= 200)
    return {
      label: "Unhealthy",
      tone: "poor",
      note: "Reduce outdoor exertion and limit exposure.",
    };
  if (aqi <= 300)
    return {
      label: "Very unhealthy",
      tone: "severe",
      note: "Avoid prolonged outdoor exertion.",
    };
  return {
    label: "Hazardous",
    tone: "severe",
    note: "Stay indoors where possible and reduce exposure.",
  };
}

export function aqiPosition(aqi: number) {
  if (aqi <= 50) return aqi * 0.4;
  if (aqi <= 100) return 20 + (aqi - 50) * 0.4;
  if (aqi <= 150) return 40 + (aqi - 100) * 0.4;
  if (aqi <= 200) return 60 + (aqi - 150) * 0.4;
  if (aqi <= 300) return 80 + (aqi - 200) * 0.15;
  return Math.min(98, 95 + (aqi - 300) * 0.015);
}

export function formatHour(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export function commuteImpact(profile: Profile) {
  const dailyKm = profile.commute === "home" ? 0 : profile.oneWayKm * 2;
  const fuelLitres = dailyKm / 15;
  const carKg = fuelLitres * 2.35;
  return {
    dailyKm,
    carKg,
    weeklyKg: carKg * 5,
    label: `${carKg.toFixed(1)} kg CO₂/day`,
  };
}

export function bestDeparture(hours: AirHour[], profile: Profile) {
  const now = Date.now();
  const available = hours.filter((item) => {
    const date = new Date(item.time);
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        hourCycle: "h23",
        timeZone: "Asia/Kolkata",
      }).format(date),
    );
    const inWindow =
      profile.departStart <= profile.departEnd
        ? hour >= profile.departStart && hour <= profile.departEnd
        : hour >= profile.departStart || hour <= profile.departEnd;
    return (
      date.getTime() >= now &&
      date.getTime() <= now + 24 * 60 * 60 * 1000 &&
      inWindow
    );
  });
  return available.sort((a, b) => a.pm25 - b.pm25)[0] ?? null;
}

export function buildPlan(
  air: AirData | null,
  profile: Profile,
  station: StationReading | null = null,
) {
  const high = (air?.aqi ?? 0) > 150 || (station?.pm25 ?? 0) >= 60;
  const severe = (air?.aqi ?? 0) > 200 || (station?.pm25 ?? 0) >= 120;
  const sensitive = profile.household !== "adults";
  const departure = bestDeparture(air?.hours ?? [], profile);
  const impact = commuteImpact(profile);
  const travel =
    profile.commute === "home"
      ? "Keep remote work or errands together today to avoid an extra trip."
      : severe
        ? "If you can, combine essential trips and use a well-fitted N95/FFP2 mask outdoors. Avoid strenuous walking beside traffic."
        : "Use metro or bus where practical, and choose a route away from heavy traffic.";
  const activity = high
    ? `Move your ${profile.activity === "none" ? "exercise" : profile.activity} indoors or shorten it. Avoid intense outdoor exercise while pollution is elevated.`
    : "Choose a lower-traffic route for outdoor activity; check conditions again before leaving.";
  const indoor = severe
    ? "Close windows during polluted periods, stop indoor smoke sources, and run a correctly sized HEPA purifier if available."
    : "Reduce indoor smoke sources first. Ventilate briefly when outdoor conditions improve and it is safe to do so.";
  return {
    travel,
    activity,
    indoor,
    departure,
    sensitive,
    severe,
    impact,
    headline: severe
      ? "Keep exposure low today"
      : high
        ? "Make the cleaner hours count"
        : "Plan around your local conditions",
  };
}
