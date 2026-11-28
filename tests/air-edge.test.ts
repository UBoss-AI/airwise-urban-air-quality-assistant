import { test } from "vitest";
import assert from "node:assert/strict";
import { aqiLevel, normalizeAirData } from "../lib/air.ts";
import { bestDeparture, buildPlan, commuteImpact } from "../lib/plan.ts";
import {
  coordinateQuerySchema,
  defaultProfile,
  profileSchema,
} from "../lib/profile.ts";

const air = (aqi = 80) => ({
  aqi,
  pm25: 30,
  observedAt: new Date().toISOString(),
  hours: [],
  source: "test",
});

test("fallback API coordinates reject absent and invalid values", () => {
  assert.equal(
    coordinateQuerySchema.safeParse({ lat: null, lon: null }).success,
    false,
  );
  assert.equal(
    coordinateQuerySchema.safeParse({ lat: "", lon: "77.209" }).success,
    false,
  );
  assert.equal(
    coordinateQuerySchema.safeParse({ lat: "Infinity", lon: "77.209" }).success,
    false,
  );
  assert.equal(
    coordinateQuerySchema.safeParse({ lat: "28.6139", lon: "77.209" }).success,
    true,
  );
});

test("AQI category boundaries remain distinct", () => {
  assert.equal(aqiLevel(50).label, "Good");
  assert.equal(aqiLevel(51).label, "Moderate");
  assert.equal(aqiLevel(150).label, "Unhealthy for sensitive groups");
  assert.equal(aqiLevel(151).label, "Unhealthy");
  assert.equal(aqiLevel(301).label, "Hazardous");
});

test("profile rejects impossible coordinates and travel windows", () => {
  assert.equal(
    profileSchema.safeParse({ ...defaultProfile, latitude: 91 }).success,
    false,
  );
  assert.equal(
    profileSchema.safeParse({ ...defaultProfile, departEnd: 24 }).success,
    false,
  );
  assert.equal(
    profileSchema.safeParse({ ...defaultProfile, commute: "flight" }).success,
    false,
  );
});

test("valid model payload preserves forecast units and India timestamps", () => {
  const result = normalizeAirData({
    current: { us_aqi: 180, pm2_5: 79, time: "2026-11-28T09:00" },
    hourly: { time: ["2026-11-28T09:00"], us_aqi: [180], pm2_5: [79] },
  });
  assert.equal(result.aqi, 180);
  assert.equal(result.pm25, 79);
  assert.equal(result.hours[0].time, "2026-11-28T09:00+05:30");
});

test("incomplete model payload cannot appear as clean air", () => {
  assert.throws(() =>
    normalizeAirData({
      current: {
        us_aqi: undefined,
        pm2_5: undefined,
        time: "2026-11-28T09:00",
      },
      hourly: { time: ["2026-11-28T09:00"], us_aqi: [80], pm2_5: [30] },
    }),
  );
});

test("null provider readings cannot silently become zero", () => {
  assert.throws(() =>
    normalizeAirData({
      current: { us_aqi: null, pm2_5: null, time: "2026-11-28T09:00" },
      hourly: { time: ["2026-11-28T09:00"], us_aqi: [null], pm2_5: [null] },
    }),
  );
});

test("null forecast hours are dropped instead of shown as clean", () => {
  const result = normalizeAirData({
    current: { us_aqi: 180, pm2_5: 79, time: "2026-11-28T09:00" },
    hourly: {
      time: ["2026-11-28T09:00", "2026-11-28T10:00"],
      us_aqi: [180, null],
      pm2_5: [79, null],
    },
  });
  assert.equal(result.hours.length, 1);
  assert.equal(result.hours[0].pm25, 79);
});

test("nearby measured PM2.5 overrides a mild forecast for conservative advice", () => {
  const station = {
    station: "Monitor",
    city: "Delhi",
    pm25: 210,
    updatedAt: new Date().toISOString(),
    distanceKm: 2,
  };
  const plan = buildPlan(air(80), defaultProfile, station);
  assert.equal(plan.severe, true);
  assert.match(plan.activity, /indoors/i);
  assert.match(plan.indoor, /HEPA/i);
});

test("nearby station still drives a plan when the model forecast fails", () => {
  const station = {
    station: "Monitor",
    city: "Delhi",
    pm25: 210,
    updatedAt: new Date().toISOString(),
    distanceKm: 2,
  };
  const plan = buildPlan(null, defaultProfile, station);
  assert.equal(plan.severe, true);
  assert.equal(plan.departure, null);
});

test("remote work does not claim savings against a nonexistent commute", () => {
  const impact = commuteImpact({
    ...defaultProfile,
    commute: "home",
    oneWayKm: 20,
  });
  assert.equal(impact.dailyKm, 0);
  assert.equal(impact.carKg, 0);
});

test("departure ignores past hours and returns no invented option", () => {
  const hour = {
    time: new Date(Date.now() - 3600000).toISOString(),
    aqi: 80,
    pm25: 20,
  };
  assert.equal(bestDeparture([hour], defaultProfile), null);
});
