import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
  if (name.length < 2 || name.length > 60)
    return NextResponse.json({ places: [] });
  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.search = new URLSearchParams({
      name,
      count: "6",
      language: "en",
      format: "json",
    }).toString();
    const response = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) throw new Error("Geocoding failed");
    const data = (await response.json()) as {
      results?: {
        id: number;
        name: string;
        admin1?: string;
        country?: string;
        latitude: number;
        longitude: number;
      }[];
    };
    return NextResponse.json({
      places: (data.results ?? []).map(
        (place: {
          id: number;
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
        }) => ({
          id: place.id,
          name: place.name,
          region: [place.admin1, place.country].filter(Boolean).join(", "),
          latitude: place.latitude,
          longitude: place.longitude,
        }),
      ),
    });
  } catch (error) {
    console.error("Geocoding request failed", error);
    return NextResponse.json(
      { places: [], error: "Location search is unavailable." },
      { status: 502 },
    );
  }
}
