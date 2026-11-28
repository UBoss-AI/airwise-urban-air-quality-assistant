import { test } from "vitest";
import assert from "node:assert/strict";
import { loadAir } from "../lib/air-client.ts";

const payload = {
  current: { us_aqi: 180, pm2_5: 79, time: "2026-11-28T09:00" },
  hourly: { time: ["2026-11-28T09:00"], us_aqi: [180], pm2_5: [79] },
};

test("browser air loader requests the selected coordinates", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return Response.json(payload);
  };
  try {
    const result = await loadAir(28.6139, 77.209, new AbortController().signal);
    assert.equal(result.aqi, 180);
    assert.equal(calls.length, 1);
    assert.match(calls[0], /latitude=28.6139/);
    assert.match(calls[0], /longitude=77.209/);
  } finally {
    globalThis.fetch = original;
  }
});

test("browser air loader uses server fallback after provider failure", async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (calls.length === 1) throw new Error("provider unavailable");
    return Response.json({
      aqi: 210,
      pm25: 95,
      observedAt: new Date().toISOString(),
      hours: [],
      source: "fallback",
    });
  };
  try {
    const result = await loadAir(28.6139, 77.209, new AbortController().signal);
    assert.equal(result.aqi, 210);
    assert.match(calls[1], /^\/api\/air\?lat=28.6139/);
  } finally {
    globalThis.fetch = original;
  }
});

test("browser air loader rejects incomplete fallback rather than showing clean air", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) =>
    String(url).startsWith("https:")
      ? new Response(null, { status: 503 })
      : Response.json({ aqi: null, pm25: null, hours: [] });
  try {
    await assert.rejects(
      loadAir(28.6139, 77.209, new AbortController().signal),
      /incomplete/i,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test("cancelled location request never loads another city's fallback", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw new DOMException("Aborted", "AbortError");
  };
  const controller = new AbortController();
  controller.abort();
  try {
    await assert.rejects(
      loadAir(28.6139, 77.209, controller.signal),
      /AbortError/,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});
