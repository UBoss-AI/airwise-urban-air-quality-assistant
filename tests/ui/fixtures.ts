import { vi } from "vitest";

const HOUR_MS = 60 * 60 * 1000;
const INDIA_OFFSET_MS = 5.5 * HOUR_MS;

/** Formats a date the way Open-Meteo does: India wall-clock time, no offset. */
function indiaLocalHour(date: Date): string {
  return (
    new Date(date.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 13) +
    ":00"
  );
}

export function forecastPayload(aqi = 212) {
  const start = Date.now() - HOUR_MS;
  const time = Array.from({ length: 30 }, (_, index) =>
    indiaLocalHour(new Date(start + index * HOUR_MS)),
  );
  return {
    current: { us_aqi: aqi, pm2_5: 140, time: time[1] },
    hourly: {
      time,
      us_aqi: time.map(() => aqi),
      pm2_5: time.map((_, index) => 60 + index),
    },
  };
}

export function stationPayload(pm25 = 187) {
  return {
    records: [
      {
        station: "ITO, Delhi - CPCB",
        city: "Delhi",
        pollutant: "PM2.5",
        avg: pm25,
        latitude: 28.628,
        longitude: 77.241,
        updated_at: new Date(Date.now() - HOUR_MS).toISOString(),
      },
    ],
  };
}

type Handler = (url: URL, init?: RequestInit) => Response | Promise<Response>;

export type Routes = {
  forecast?: Handler;
  fallback?: Handler;
  stationIndex?: Handler;
  stationCity?: Handler;
  places?: Handler;
  advice?: Handler;
};

/**
 * Replaces global fetch with a router for the app's upstream and API calls,
 * so UI tests exercise real hooks and components without network access.
 */
export function mockNetwork(routes: Routes = {}) {
  const defaults: Required<Routes> = {
    forecast: () => Response.json(forecastPayload()),
    fallback: () => new Response(null, { status: 502 }),
    stationIndex: () =>
      Response.json({
        cities: [
          { slug: "delhi", name: "Delhi", latitude: 28.63, longitude: 77.2 },
        ],
      }),
    stationCity: () => Response.json(stationPayload()),
    places: () =>
      Response.json({
        places: [
          {
            id: 99,
            name: "Pune",
            region: "Maharashtra, India",
            latitude: 18.52,
            longitude: 73.85,
          },
        ],
      }),
    advice: () => Response.json({ answer: "Keep outdoor play short today." }),
  };
  const handlers = { ...defaults, ...routes };
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      if (url.hostname === "air-quality-api.open-meteo.com")
        return handlers.forecast(url, init);
      if (url.hostname === "snapdata.dev")
        return url.pathname.endsWith("index.json")
          ? handlers.stationIndex(url, init)
          : handlers.stationCity(url, init);
      if (url.pathname === "/api/air") return handlers.fallback(url, init);
      if (url.pathname === "/api/places") return handlers.places(url, init);
      if (url.pathname === "/api/advice") return handlers.advice(url, init);
      throw new Error(`Unexpected request: ${url}`);
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
