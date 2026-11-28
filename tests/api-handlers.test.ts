import { beforeEach, describe, expect, test, vi } from "vitest";
import { MAX_ADVICE_BODY_BYTES } from "../lib/constants.ts";
import { defaultProfile } from "../lib/profile.ts";
import { createRateLimiter } from "../lib/rate-limit.ts";
import { handleAdviceRequest } from "../lib/server/advice-handler.ts";
import { handleAirRequest } from "../lib/server/air-handler.ts";
import { handlePlacesRequest } from "../lib/server/places-handler.ts";

const ORIGIN = "https://airwise.example";
const validBody = {
  question: "Can my child play outdoors?",
  profile: defaultProfile,
  air: { aqi: 180, pm25: 79, observedAt: "2026-11-28T09:00+05:30" },
  station: null,
};
const geminiReply = (text: string) =>
  Response.json({ candidates: [{ content: { parts: [{ text }] } }] });

function adviceRequest(
  body: unknown = validBody,
  headers: Record<string, string> = {},
) {
  return new Request(`${ORIGIN}/api/advice`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const generousLimiter = () => createRateLimiter({ limit: 100, windowMs: 1000 });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/advice", () => {
  test("returns the model answer for a valid request", async () => {
    const fetchImpl = vi.fn(async () => geminiReply("Keep play indoors."));
    const response = await handleAdviceRequest(adviceRequest(), {
      apiKey: "server-key",
      rateLimiter: generousLimiter(),
      fetchImpl,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      answer: "Keep play indoors.",
      model: "Gemini 3.5 Flash Lite",
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test("sends the key in a header and the question in the prompt", async () => {
    const fetchImpl = vi.fn(async () => geminiReply("ok"));
    await handleAdviceRequest(adviceRequest(), {
      apiKey: "server-key",
      rateLimiter: generousLimiter(),
      fetchImpl,
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).not.toContain("server-key");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("server-key");
    expect(String(init.body)).toContain("Can my child play outdoors?");
  });

  test("rejects malformed JSON", async () => {
    const response = await handleAdviceRequest(adviceRequest("{oops"), {
      apiKey: "server-key",
      rateLimiter: generousLimiter(),
    });
    expect(response.status).toBe(400);
  });

  test("rejects an invalid profile without calling the model", async () => {
    const fetchImpl = vi.fn();
    const response = await handleAdviceRequest(
      adviceRequest({
        ...validBody,
        profile: { ...defaultProfile, latitude: 400 },
      }),
      { apiKey: "server-key", rateLimiter: generousLimiter(), fetchImpl },
    );
    expect(response.status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("rejects an oversized body", async () => {
    const response = await handleAdviceRequest(
      adviceRequest({
        ...validBody,
        padding: "x".repeat(MAX_ADVICE_BODY_BYTES),
      }),
      { apiKey: "server-key", rateLimiter: generousLimiter() },
    );
    expect(response.status).toBe(400);
  });

  test("rejects requests sent from another site", async () => {
    const fetchImpl = vi.fn();
    const response = await handleAdviceRequest(
      adviceRequest(validBody, { "Sec-Fetch-Site": "cross-site" }),
      { apiKey: "server-key", rateLimiter: generousLimiter(), fetchImpl },
    );
    expect(response.status).toBe(403);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test.each(["same-origin", "same-site", "none"])(
    "accepts a %s browser request",
    async (site) => {
      const response = await handleAdviceRequest(
        adviceRequest(validBody, { "Sec-Fetch-Site": site }),
        {
          apiKey: "server-key",
          rateLimiter: generousLimiter(),
          fetchImpl: async () => geminiReply("ok"),
        },
      );
      expect(response.status).toBe(200);
    },
  );

  test("limits each visitor independently", async () => {
    const rateLimiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    const deps = {
      apiKey: "server-key",
      rateLimiter,
      fetchImpl: async () => geminiReply("ok"),
    };
    const from = (ip: string) =>
      adviceRequest(validBody, { "cf-connecting-ip": ip });
    expect((await handleAdviceRequest(from("1.1.1.1"), deps)).status).toBe(200);
    expect((await handleAdviceRequest(from("1.1.1.1"), deps)).status).toBe(429);
    expect((await handleAdviceRequest(from("2.2.2.2"), deps)).status).toBe(200);
  });

  test("reports a missing key without exposing configuration", async () => {
    const response = await handleAdviceRequest(adviceRequest(), {
      apiKey: undefined,
      rateLimiter: generousLimiter(),
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "AI advice is not configured yet.",
    });
  });

  test.each([
    ["an upstream error", async () => new Response("quota", { status: 429 })],
    ["an empty answer", async () => Response.json({ candidates: [] })],
    [
      "a network failure",
      async () => {
        throw new Error("secret-internal-detail");
      },
    ],
  ])("hides %s behind a generic message", async (_name, fetchImpl) => {
    const response = await handleAdviceRequest(adviceRequest(), {
      apiKey: "server-key",
      rateLimiter: generousLimiter(),
      fetchImpl,
    });
    const text = await response.text();
    expect(response.status).toBe(502);
    expect(text).toContain("temporarily unavailable");
    expect(text).not.toContain("secret-internal-detail");
    expect(text).not.toContain("server-key");
  });
});

describe("GET /api/air", () => {
  const airRequest = (query: string) =>
    new Request(`${ORIGIN}/api/air${query}`);
  const providerPayload = {
    current: { us_aqi: 180, pm2_5: 79, time: "2026-11-28T09:00" },
    hourly: { time: ["2026-11-28T09:00"], us_aqi: [180], pm2_5: [79] },
  };

  test("returns the normalised forecast for valid coordinates", async () => {
    const fetchImpl = vi.fn(async () => Response.json(providerPayload));
    const response = await handleAirRequest(
      airRequest("?lat=28.6139&lon=77.209"),
      fetchImpl,
    );
    const body = (await response.json()) as { aqi: number; source: string };
    expect(response.status).toBe(200);
    expect(body.aqi).toBe(180);
    expect(body.source).toMatch(/forecast model/);
    expect(response.headers.get("Cache-Control")).toContain("max-age=300");
    const [url] = fetchImpl.mock.calls[0] as unknown as [URL];
    expect(url.hostname).toBe("air-quality-api.open-meteo.com");
    expect(url.searchParams.get("latitude")).toBe("28.6139");
  });

  test.each(["", "?lat=91&lon=77", "?lat=abc&lon=77", "?lat=28.6"])(
    "rejects invalid coordinates %s",
    async (query) => {
      const fetchImpl = vi.fn();
      const response = await handleAirRequest(airRequest(query), fetchImpl);
      expect(response.status).toBe(400);
      expect(fetchImpl).not.toHaveBeenCalled();
    },
  );

  test("fails closed when the provider errors or returns incomplete data", async () => {
    const failing = await handleAirRequest(
      airRequest("?lat=28.6&lon=77.2"),
      async () => new Response("down", { status: 500 }),
    );
    const incomplete = await handleAirRequest(
      airRequest("?lat=28.6&lon=77.2"),
      async () => Response.json({ current: { us_aqi: null } }),
    );
    expect(failing.status).toBe(502);
    expect(incomplete.status).toBe(502);
    expect(await incomplete.json()).toEqual({
      error: "Live air data is unavailable. Try again shortly.",
    });
  });
});

describe("GET /api/places", () => {
  const placesRequest = (name: string) =>
    new Request(`${ORIGIN}/api/places?name=${encodeURIComponent(name)}`);

  test("returns a minimal, validated list of places", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({
        results: [
          {
            id: 7,
            name: "Pune",
            admin1: "Maharashtra",
            country: "India",
            latitude: 18.52,
            longitude: 73.85,
            population: 3124458,
          },
        ],
      }),
    );
    const response = await handlePlacesRequest(
      placesRequest("Pune"),
      generousLimiter(),
      fetchImpl,
    );
    expect(await response.json()).toEqual({
      places: [
        {
          id: 7,
          name: "Pune",
          region: "Maharashtra, India",
          latitude: 18.52,
          longitude: 73.85,
        },
      ],
    });
  });

  test.each(["", "a", "x".repeat(61)])(
    "ignores a query of unusable length without calling the provider",
    async (name) => {
      const fetchImpl = vi.fn();
      const response = await handlePlacesRequest(
        placesRequest(name),
        generousLimiter(),
        fetchImpl,
      );
      expect(await response.json()).toEqual({ places: [] });
      expect(fetchImpl).not.toHaveBeenCalled();
    },
  );

  test("encodes the search text so it cannot alter the provider URL", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ results: [] }));
    await handlePlacesRequest(
      placesRequest("Delhi&count=999"),
      generousLimiter(),
      fetchImpl,
    );
    const [url] = fetchImpl.mock.calls[0] as unknown as [URL];
    expect(url.searchParams.get("name")).toBe("Delhi&count=999");
    expect(url.searchParams.get("count")).toBe("6");
  });

  test("returns an empty list when the provider has no results", async () => {
    const response = await handlePlacesRequest(
      placesRequest("Nowhereville"),
      generousLimiter(),
      async () => Response.json({}),
    );
    expect(await response.json()).toEqual({ places: [] });
  });

  test("rejects malformed provider data and upstream errors", async () => {
    const malformed = await handlePlacesRequest(
      placesRequest("Pune"),
      generousLimiter(),
      async () => Response.json({ results: [{ id: "x", latitude: 999 }] }),
    );
    const failing = await handlePlacesRequest(
      placesRequest("Pune"),
      generousLimiter(),
      async () => new Response(null, { status: 503 }),
    );
    expect(malformed.status).toBe(502);
    expect(failing.status).toBe(502);
  });

  test("rate limits repeated searches", async () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    const fetchImpl = async () => Response.json({ results: [] });
    await handlePlacesRequest(placesRequest("Pune"), limiter, fetchImpl);
    const blocked = await handlePlacesRequest(
      placesRequest("Pune"),
      limiter,
      fetchImpl,
    );
    expect(blocked.status).toBe(429);
  });
});
