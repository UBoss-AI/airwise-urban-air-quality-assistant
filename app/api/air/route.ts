import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AirData } from "@/lib/air";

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
      throw new Error(`Air provider returned ${response.status}`);
    const data = (await response.json()) as {
      current?: { us_aqi?: number; pm2_5?: number; time?: string };
      hourly?: { time?: string[]; us_aqi?: number[]; pm2_5?: number[] };
    };
    const times = data.hourly?.time ?? [];
    const aqiValues = data.hourly?.us_aqi ?? [];
    const pm25Values = data.hourly?.pm2_5 ?? [];
    const count = Math.min(times.length, aqiValues.length, pm25Values.length);
    const hours = Array.from({ length: count }, (_, index) => ({
      time: `${times[index]}+05:30`,
      aqi: Number(aqiValues[index]),
      pm25: Number(pm25Values[index]),
    })).filter(
      (hour) => Number.isFinite(hour.aqi) && Number.isFinite(hour.pm25),
    );
    const result: AirData = {
      aqi: Number(data.current?.us_aqi),
      pm25: Number(data.current?.pm2_5),
      observedAt: `${data.current?.time}+05:30`,
      hours,
      source: "Open-Meteo / CAMS forecast model · US AQI",
    };
    if (
      !Number.isFinite(result.aqi) ||
      !Number.isFinite(result.pm25) ||
      !hours.length
    )
      throw new Error("Air provider returned incomplete data");
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=900",
      },
    });
  } catch (error) {
    console.error("Air provider request failed", error);
    return NextResponse.json(
      { error: "Live air data is unavailable. Try again shortly." },
      { status: 502 },
    );
  }
}
