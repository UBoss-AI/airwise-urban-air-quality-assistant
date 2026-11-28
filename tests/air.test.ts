import { test } from "vitest";
import assert from "node:assert/strict";
import { aqiLevel, normalizeAirData } from "../lib/air.ts";
import { bestDeparture, buildPlan, commuteImpact } from "../lib/plan.ts";
import { defaultProfile } from "../lib/profile.ts";
import { nearestFreshReading } from "../lib/stations.ts";

test("AQI guidance escalates for hazardous conditions", () => {
  assert.equal(aqiLevel(75).label, "Moderate");
  assert.equal(aqiLevel(350).label, "Hazardous");
});

test("nearby CPCB reading prefers the closest recent PM2.5 station", () => {
  const now = Date.now();
  const row = (
    station: string,
    latitude: number,
    avg: number,
    ageHours = 1,
  ) => ({
    station,
    city: "Delhi",
    pollutant: "PM2.5",
    avg,
    latitude,
    longitude: 77.209,
    updated_at: new Date(now - ageHours * 3600000).toISOString(),
  });
  const result = nearestFreshReading(
    [
      row("far", 28.7, 220),
      row("stale", 28.614, 500, 7),
      row("nearest", 28.615, 190),
    ],
    28.6139,
    77.209,
    now,
  );
  assert.equal(result?.station, "nearest");
  assert.equal(result?.pm25, 190);
  assert.equal(
    nearestFreshReading([row("stale", 28.614, 500, 7)], 28.6139, 77.209, now),
    null,
  );
});

test("commute calculation uses declared petrol assumptions", () => {
  const result = commuteImpact({ ...defaultProfile, oneWayKm: 15 });
  assert.equal(result.dailyKm, 30);
  assert.equal(result.carKg, 4.7);
});

test("departure stays inside the selected window and chooses lower PM2.5", () => {
  const base = new Date(Date.now() + 60 * 60 * 1000);
  const hours = [0, 1, 2].map((offset) => ({
    time: new Date(base.getTime() + offset * 60 * 60 * 1000).toISOString(),
    aqi: 150,
    pm25: [85, 40, 70][offset],
  }));
  const localHours = hours.map((hour) =>
    Number(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        hourCycle: "h23",
        timeZone: "Asia/Kolkata",
      }).format(new Date(hour.time)),
    ),
  );
  const profile = {
    ...defaultProfile,
    departStart: localHours[0],
    departEnd: localHours[2],
  };
  assert.equal(bestDeparture(hours, profile)?.pm25, 40);
});

test("severe air triggers reduced outdoor effort", () => {
  const plan = buildPlan(
    {
      aqi: 260,
      pm25: 135,
      observedAt: new Date().toISOString(),
      hours: [],
      source: "test",
    },
    defaultProfile,
  );
  assert.match(plan.activity, /indoors/i);
  assert.equal(plan.sensitive, true);
});

test("air payload rejects missing live readings", () => {
  assert.throws(() =>
    normalizeAirData({
      hourly: { time: ["2026-11-27T10:00"], us_aqi: [180], pm2_5: [70] },
    }),
  );
});
