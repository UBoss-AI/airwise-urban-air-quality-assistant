import { test } from "vitest";
import assert from "node:assert/strict";
import {
  distanceKm,
  loadNearbyStation,
  nearestFreshReading,
} from "../lib/stations.ts";

const location = { latitude: 28.6139, longitude: 77.209 };
const recent = () => new Date(Date.now() - 60 * 60_000).toISOString();
const row = (overrides = {}) => ({
  station: "Central Delhi",
  city: "Delhi",
  pollutant: "PM2.5",
  avg: 125,
  latitude: location.latitude,
  longitude: location.longitude,
  updated_at: recent(),
  ...overrides,
});

test("station distance uses geographic coordinates", () => {
  assert.equal(distanceKm(28.6, 77.2, 28.6, 77.2), 0);
  assert.ok(distanceKm(28.6, 77.2, 28.7, 77.2) > 10);
});

test("station readings exclude missing, negative, and wrong-pollutant values", () => {
  const result = nearestFreshReading(
    [
      row({ station: "missing", avg: null }),
      row({ station: "negative", avg: -1 }),
      row({ station: "PM10", pollutant: "PM10" }),
      row({ station: "valid", latitude: 28.615 }),
    ],
    location.latitude,
    location.longitude,
  );
  assert.equal(result?.station, "valid");
});

test("station readings exclude future, stale, distant and invalid coordinates", () => {
  const now = Date.now();
  const candidates = [
    row({ updated_at: new Date(now + 60_000).toISOString() }),
    row({ updated_at: new Date(now - 7 * 60 * 60_000).toISOString() }),
    row({ latitude: 29.1 }),
    row({ latitude: 900 }),
    row({ longitude: Number.NaN }),
  ];
  assert.equal(
    nearestFreshReading(candidates, location.latitude, location.longitude, now),
    null,
  );
});

test("station feed chooses the nearest valid monitor across adjacent cities", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith("index.json"))
      return Response.json({
        cities: [
          { slug: "delhi", name: "Delhi", latitude: 28.63, longitude: 77.16 },
          { slug: "noida", name: "Noida", latitude: 28.58, longitude: 77.32 },
        ],
      });
    if (String(url).includes("delhi.json"))
      return Response.json({
        records: [row({ station: "Delhi", latitude: 28.65 })],
      });
    return Response.json({
      records: [row({ station: "Noida", latitude: 28.615 })],
    });
  };
  try {
    const result = await loadNearbyStation(
      location.latitude,
      location.longitude,
      new AbortController().signal,
    );
    assert.equal(result?.station, "Noida");
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = original;
  }
});

test("station feed returns no measurement when no city is nearby", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({
      cities: [{ slug: "delhi", latitude: 28.63, longitude: 77.16 }],
    });
  };
  try {
    assert.equal(
      await loadNearbyStation(12.9, 77.6, new AbortController().signal),
      null,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("station feed fails closed when provider is unavailable", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("network unavailable");
  };
  try {
    assert.equal(
      await loadNearbyStation(
        location.latitude,
        location.longitude,
        new AbortController().signal,
      ),
      null,
    );
  } finally {
    globalThis.fetch = original;
  }
});
