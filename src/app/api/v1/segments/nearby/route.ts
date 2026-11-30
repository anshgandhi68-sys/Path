import { NextResponse } from "next/server";
import { findNearbySegments } from "@/lib/geospatial/geo";
import { readDb } from "@/lib/storage/repository";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  const radiusMeters = Math.min(
    2000,
    Math.max(25, Number(url.searchParams.get("radiusMeters") || "350"))
  );

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(
      { error: "Valid lat and lng query parameters are required." },
      { status: 400 }
    );
  }

  const db = readDb();
  const matches = findNearbySegments([lng, lat], db.segments, radiusMeters);
  return NextResponse.json({
    center: [lng, lat],
    radiusMeters,
    count: matches.length,
    segments: matches.map((m) => ({
      ...m.segment,
      distanceMeters: m.distanceMeters,
    })),
  });
}
