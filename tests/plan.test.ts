import { describe, expect, test } from "vitest";
import { aqiLevel, aqiPosition, upcomingHours } from "../lib/air.ts";
import {
  ASSUMED_KM_PER_LITRE,
  PETROL_KG_CO2_PER_LITRE,
} from "../lib/constants.ts";
import {
  bestDeparture,
  buildPlan,
  commuteImpact,
  isHourInWindow,
} from "../lib/plan.ts";
import { defaultProfile } from "../lib/profile.ts";

const HOUR_MS = 60 * 60 * 1000;
// 2026-11-28 06:00 IST, so forecast hours map to predictable India clock hours.
const NOW = Date.parse("2026-11-28T06:00:00+05:30");
const hourAt = (indiaHour: number, pm25: number) => ({
  time: new Date(NOW + (indiaHour - 6) * HOUR_MS).toISOString(),
  aqi: 150,
  pm25,
});
const air = (aqi: number) => ({
  aqi,
  pm25: 40,
  observedAt: new Date(NOW).toISOString(),
  hours: [],
  source: "test",
});
const station = (pm25: number) => ({
  station: "Monitor",
  city: "Delhi",
  pm25,
  updatedAt: new Date(NOW).toISOString(),
  distanceKm: 2,
});

describe("isHourInWindow", () => {
  test("includes both ends of a same-day window", () => {
    expect(isHourInWindow(8, 8, 10)).toBe(true);
    expect(isHourInWindow(10, 8, 10)).toBe(true);
    expect(isHourInWindow(11, 8, 10)).toBe(false);
  });

  test("supports a window that wraps past midnight", () => {
    expect(isHourInWindow(23, 22, 2)).toBe(true);
    expect(isHourInWindow(1, 22, 2)).toBe(true);
    expect(isHourInWindow(12, 22, 2)).toBe(false);
  });
});

describe("bestDeparture", () => {
  const profile = { ...defaultProfile, departStart: 8, departEnd: 10 };

  test("chooses the lowest PM2.5 hour inside the travel window", () => {
    const hours = [hourAt(7, 10), hourAt(8, 90), hourAt(9, 55), hourAt(10, 70)];
    expect(bestDeparture(hours, profile, NOW)?.pm25).toBe(55);
  });

  test("ignores a cleaner hour outside the window", () => {
    const hours = [hourAt(8, 90), hourAt(12, 5)];
    expect(bestDeparture(hours, profile, NOW)?.pm25).toBe(90);
  });

  test("does not look more than 24 hours ahead", () => {
    expect(bestDeparture([hourAt(33, 5)], profile, NOW)).toBeNull();
  });

  test("returns null for an empty forecast", () => {
    expect(bestDeparture([], profile, NOW)).toBeNull();
  });
});

describe("commuteImpact", () => {
  test("applies the documented formula to the round trip", () => {
    const impact = commuteImpact({ ...defaultProfile, oneWayKm: 10 });
    const expected = (20 / ASSUMED_KM_PER_LITRE) * PETROL_KG_CO2_PER_LITRE;
    expect(impact.dailyKm).toBe(20);
    expect(impact.carKg).toBeCloseTo(expected, 10);
    expect(impact.weeklyKg).toBeCloseTo(expected * 5, 10);
    expect(impact.label).toBe("3.1 kg CO₂/day");
  });

  test("a zero-distance commute produces zero emissions", () => {
    expect(commuteImpact({ ...defaultProfile, oneWayKm: 0 }).carKg).toBe(0);
  });
});

describe("buildPlan", () => {
  test("clean conditions keep the general guidance", () => {
    const plan = buildPlan(air(60), defaultProfile);
    expect(plan.severe).toBe(false);
    expect(plan.headline).toBe("Plan around your local conditions");
    expect(plan.travel).toMatch(/metro or bus/i);
    expect(plan.indoor).toMatch(/ventilate briefly/i);
  });

  test("elevated but not severe air moves exercise indoors", () => {
    const plan = buildPlan(air(170), { ...defaultProfile, activity: "run" });
    expect(plan.severe).toBe(false);
    expect(plan.headline).toBe("Make the cleaner hours count");
    expect(plan.activity).toMatch(/move your run indoors/i);
  });

  test("severe air recommends masks and closed windows", () => {
    const plan = buildPlan(air(240), defaultProfile);
    expect(plan.severe).toBe(true);
    expect(plan.headline).toBe("Keep exposure low today");
    expect(plan.travel).toMatch(/N95/);
    expect(plan.indoor).toMatch(/close windows/i);
  });

  test("thresholds are exclusive for AQI and inclusive for measured PM2.5", () => {
    expect(buildPlan(air(200), defaultProfile).severe).toBe(false);
    expect(buildPlan(air(201), defaultProfile).severe).toBe(true);
    expect(buildPlan(null, defaultProfile, station(119)).severe).toBe(false);
    expect(buildPlan(null, defaultProfile, station(120)).severe).toBe(true);
  });

  test("advice adapts to the household and commute", () => {
    const adults = buildPlan(air(240), {
      ...defaultProfile,
      household: "adults",
    });
    const remote = buildPlan(air(240), { ...defaultProfile, commute: "home" });
    expect(adults.sensitive).toBe(false);
    expect(buildPlan(air(240), defaultProfile).sensitive).toBe(true);
    expect(remote.travel).toMatch(/remote work/i);
    expect(remote.impact.carKg).toBe(0);
  });

  test("no planned activity is described generically", () => {
    const plan = buildPlan(air(240), { ...defaultProfile, activity: "none" });
    expect(plan.activity).toMatch(/move your exercise indoors/i);
  });
});

describe("AQI presentation", () => {
  test("each band maps to a tone used for colour-independent labels", () => {
    expect(aqiLevel(40).tone).toBe("good");
    expect(aqiLevel(90).tone).toBe("moderate");
    expect(aqiLevel(180).tone).toBe("poor");
    expect(aqiLevel(260).tone).toBe("severe");
    expect(aqiLevel(260).label).toBe("Very unhealthy");
  });

  test("scale position grows with AQI and never leaves the track", () => {
    expect(aqiPosition(0)).toBe(0);
    expect(aqiPosition(100)).toBe(40);
    expect(aqiPosition(200)).toBe(80);
    expect(aqiPosition(250)).toBeCloseTo(87.5);
    expect(aqiPosition(5000)).toBe(98);
  });

  test("upcoming hours drop the past and respect the limit", () => {
    const hours = [hourAt(5, 1), hourAt(6, 2), hourAt(7, 3), hourAt(8, 4)];
    expect(upcomingHours(hours, NOW, 2).map((hour) => hour.pm25)).toEqual([
      2, 3,
    ]);
    expect(upcomingHours([], NOW, 12)).toEqual([]);
  });
});
