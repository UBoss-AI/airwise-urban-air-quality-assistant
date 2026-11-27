import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizeAirData } from "@/lib/air";

export const runtime = "edge";

const coordinates = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export async function GET(request: NextRequest) {
  const parsed = coordinates.safeParse({
    lat: request.nextUrl.searchParams.get("lat"),
    lon: request.nextUrl.searchParams.get("lon"),
  });
  if (!parsed.success)
    return NextResponse.json(
      { error: "Choose a valid location." },
      { status: 400 },
    );
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: String(parsed.data.lat),
    longitude: String(parsed.data.lon),
    current: "us_aqi,pm2_5",
    hourly: "us_aqi,pm2_5",
    forecast_days: "2",
    timezone: "Asia/Kolkata",
  }).toString();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(9000),
      next: { revalidate: 900 },
    });
    if (!response.ok)
      throw new Error(
        `Air provider returned ${response.status}: ${(await response.text()).slice(0, 180)}`,
      );
    const result = normalizeAirData(await response.json());
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=900",
      },
    });
  } catch (error) {
    console.error("Air provider request failed: " + String(error));
    return NextResponse.json(
      { error: "Live air data is unavailable. Try again shortly." },
      { status: 502 },
    );
  }
}
