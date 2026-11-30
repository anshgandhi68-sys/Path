import { NextResponse } from "next/server";
import { readDb } from "@/lib/storage/repository";
import {
  METRO_BBOX,
  graphNodesToSearchPlaces,
  matchCityPlaces,
  type CityPlace,
} from "@/lib/geospatial/city-places";

interface NominatimHit {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  class?: string;
}

function mapNominatimCategory(cls?: string, type?: string): CityPlace["category"] {
  const c = (cls || "").toLowerCase();
  const t = (type || "").toLowerCase();
  if (t.includes("hospital") || t.includes("clinic")) return "hospital";
  if (t.includes("subway") || t.includes("station")) return "metro";
  if (t.includes("aerodrome") || t.includes("airport")) return "airport";
  if (c === "amenity" && (t.includes("university") || t.includes("college") || t.includes("school"))) return "campus";
  if (c === "leisure" || t.includes("park") || t.includes("garden")) return "park";
  if (c === "shop" || t.includes("mall") || t.includes("marketplace")) return "commercial";
  return "civic";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const rawCity = (searchParams.get("city") || "all").toLowerCase();
  const city: "bengaluru" | "mumbai" | "all" =
    rawCity === "bengaluru" || rawCity === "bangalore"
      ? "bengaluru"
      : rawCity === "mumbai"
      ? "mumbai"
      : "all";

  const db = readDb();
  const graphPlaces = graphNodesToSearchPlaces(db.nodes).filter(
    (p) => city === "all" || p.city === city
  );

  // Match curated hubs + audited graph nodes immediately
  const localPlaces = matchCityPlaces(q, city, 10);
  const matchingGraph = q
    ? graphPlaces.filter((gp) => gp.name.toLowerCase().includes(q.toLowerCase()))
    : graphPlaces.slice(0, 6);

  // Deduplicate by linkedGraphNodeId / approximate coordinate proximity
  const combined: CityPlace[] = [...matchingGraph];
  for (const lp of localPlaces) {
    if (
      !combined.some(
        (existing) =>
          (lp.linkedGraphNodeId && existing.linkedGraphNodeId === lp.linkedGraphNodeId) ||
          existing.name === lp.name
      )
    ) {
      combined.push(lp);
    }
  }

  // If user typed a specific address/place query (>= 3 chars), enrich live via OpenStreetMap Nominatim
  if (q.length >= 3) {
    try {
      const targetCities: Array<"bengaluru" | "mumbai"> =
        city === "all" ? ["bengaluru", "mumbai"] : [city];

      const nominatimCalls = targetCities.map(async (cKey) => {
        const box = METRO_BBOX[cKey];
        const cityName = cKey === "bengaluru" ? "Bengaluru" : "Mumbai";
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&bounded=1&viewbox=${box.minLng},${box.maxLat},${box.maxLng},${box.minLat}&q=${encodeURIComponent(
          `${q}, ${cityName}, India`
        )}`;
        const res = await fetch(url, {
          headers: {
            "User-Agent": "PATH-Continuity-Engine/2.0 (IIT-Bombay-Techfest)",
            "Accept-Language": "en",
          },
          signal: AbortSignal.timeout(2800),
          cache: "no-store",
        });
        if (!res.ok) return [] as CityPlace[];
        const hits = (await res.json()) as NominatimHit[];
        return hits.map((hit) => {
          const shortTitle = hit.display_name.split(",").slice(0, 3).join(",").trim();
          return {
            placeId: `osm-${hit.place_id}`,
            city: cKey,
            name: shortTitle,
            zone: `Live OSM · ${cityName}`,
            category: mapNominatimCategory(hit.class, hit.type),
            coordinates: [Number(hit.lon), Number(hit.lat)] as [number, number],
            aliases: [hit.display_name.toLowerCase()],
            accessibilityNote:
              "Live OpenStreetMap geocoded location — routes will evaluate street kerbs, slopes & crossings transparently.",
          } satisfies CityPlace;
        });
      });

      const resolvedLists = await Promise.all(nominatimCalls);
      for (const hit of resolvedLists.flat()) {
        const duplicate = combined.some(
          (e) =>
            Math.abs(e.coordinates[0] - hit.coordinates[0]) < 0.0012 &&
            Math.abs(e.coordinates[1] - hit.coordinates[1]) < 0.0012
        );
        if (!duplicate) {
          combined.push(hit);
        }
      }
    } catch {
      // Resilient offline fallback: curated index already populated
    }
  }

  return NextResponse.json({
    query: q,
    city,
    places: combined.slice(0, 14),
    totalIndexedPlaces: graphPlaces.length + matchCityPlaces("", city, 200).length,
  });
}
