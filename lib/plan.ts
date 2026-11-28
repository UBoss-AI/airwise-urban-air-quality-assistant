import type { AirData, AirHour } from "./air.ts";
import { indiaHourOfDay } from "./air.ts";
import {
  ASSUMED_KM_PER_LITRE,
  COMMUTE_DAYS_PER_WEEK,
  DEPARTURE_LOOKAHEAD_MS,
  HIGH_PM25_UG_M3,
  HIGH_US_AQI,
  PETROL_KG_CO2_PER_LITRE,
  SEVERE_PM25_UG_M3,
  SEVERE_US_AQI,
} from "./constants.ts";
import type { Profile } from "./profile.ts";
import type { StationReading } from "./stations.ts";

export type CommuteImpact = {
  dailyKm: number;
  carKg: number;
  weeklyKg: number;
  label: string;
};

export type DailyPlan = {
  headline: string;
  travel: string;
  activity: string;
  indoor: string;
  departure: AirHour | null;
  sensitive: boolean;
  severe: boolean;
  impact: CommuteImpact;
};

/**
 * Estimates petrol-car tailpipe CO2 for the visitor's round trip.
 * Formula: round-trip km ÷ assumed km/L × kg CO2 per litre.
 */
export function commuteImpact(profile: Profile): CommuteImpact {
  const dailyKm = profile.commute === "home" ? 0 : profile.oneWayKm * 2;
  const carKg = (dailyKm / ASSUMED_KM_PER_LITRE) * PETROL_KG_CO2_PER_LITRE;
  return {
    dailyKm,
    carKg,
    weeklyKg: carKg * COMMUTE_DAYS_PER_WEEK,
    label: `${carKg.toFixed(1)} kg CO₂/day`,
  };
}

/** True when an hour of day falls inside a window that may wrap past midnight. */
export function isHourInWindow(
  hour: number,
  start: number,
  end: number,
): boolean {
  return start <= end
    ? hour >= start && hour <= end
    : hour >= start || hour <= end;
}

/**
 * Picks the lowest forecast PM2.5 hour inside the visitor's travel window
 * within the next 24 hours. Returns null rather than inventing an option.
 */
export function bestDeparture(
  hours: AirHour[],
  profile: Profile,
  now = Date.now(),
): AirHour | null {
  const candidates = hours.filter((item) => {
    const date = new Date(item.time);
    const time = date.getTime();
    return (
      time >= now &&
      time <= now + DEPARTURE_LOOKAHEAD_MS &&
      isHourInWindow(
        indiaHourOfDay(date),
        profile.departStart,
        profile.departEnd,
      )
    );
  });
  return candidates.reduce<AirHour | null>(
    (best, hour) => (!best || hour.pm25 < best.pm25 ? hour : best),
    null,
  );
}

function travelAdvice(profile: Profile, severe: boolean): string {
  if (profile.commute === "home")
    return "Keep remote work or errands together today to avoid an extra trip.";
  if (severe)
    return "If you can, combine essential trips and use a well-fitted N95/FFP2 mask outdoors. Avoid strenuous walking beside traffic.";
  return "Use metro or bus where practical, and choose a route away from heavy traffic.";
}

function activityAdvice(profile: Profile, high: boolean): string {
  if (!high)
    return "Choose a lower-traffic route for outdoor activity; check conditions again before leaving.";
  const activity = profile.activity === "none" ? "exercise" : profile.activity;
  return `Move your ${activity} indoors or shorten it. Avoid intense outdoor exercise while pollution is elevated.`;
}

function indoorAdvice(severe: boolean): string {
  return severe
    ? "Close windows during polluted periods, stop indoor smoke sources, and run a correctly sized HEPA purifier if available."
    : "Reduce indoor smoke sources first. Ventilate briefly when outdoor conditions improve and it is safe to do so.";
}

function planHeadline(high: boolean, severe: boolean): string {
  if (severe) return "Keep exposure low today";
  if (high) return "Make the cleaner hours count";
  return "Plan around your local conditions";
}

/**
 * Builds the deterministic daily plan. A nearby measured PM2.5 reading and
 * the modelled US AQI are both checked, and the more cautious result wins.
 */
export function buildPlan(
  air: AirData | null,
  profile: Profile,
  station: StationReading | null = null,
): DailyPlan {
  const modelAqi = air?.aqi ?? 0;
  const measuredPm25 = station?.pm25 ?? 0;
  const high = modelAqi > HIGH_US_AQI || measuredPm25 >= HIGH_PM25_UG_M3;
  const severe = modelAqi > SEVERE_US_AQI || measuredPm25 >= SEVERE_PM25_UG_M3;
  return {
    headline: planHeadline(high, severe),
    travel: travelAdvice(profile, severe),
    activity: activityAdvice(profile, high),
    indoor: indoorAdvice(severe),
    departure: bestDeparture(air?.hours ?? [], profile),
    sensitive: profile.household !== "adults",
    severe,
    impact: commuteImpact(profile),
  };
}
