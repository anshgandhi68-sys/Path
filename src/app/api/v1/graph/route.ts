import { NextResponse } from "next/server";
import { readDb } from "@/lib/storage/repository";
import { graphToFeatureCollection } from "@/lib/geospatial/geo";
import { PILOT_AREA_BOUNDS, PILOT_GRAPH_VERSION } from "@/lib/geospatial/pilot-graph";
import { DEFAULT_PROFILES } from "@/lib/geospatial/profiles";
import { evaluateSegmentForProfile } from "@/lib/routing/continuity-engine";
import { MOBILITY_PROFILE_TYPES, type MobilityProfileType } from "@/lib/types/raahi";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const profileParam = url.searchParams.get("profile") as MobilityProfileType | null;
  const includeGeoJson = url.searchParams.get("format") === "geojson";

  const db = readDb();
  const profileType: MobilityProfileType =
    profileParam && MOBILITY_PROFILE_TYPES.includes(profileParam)
      ? profileParam
      : "manual_wheelchair";
  const constraints = DEFAULT_PROFILES[profileType].configurableConstraints;

  const segmentsWithEval = db.segments.map((seg) => ({
    ...seg,
    evaluation: evaluateSegmentForProfile(seg, profileType, constraints),
  }));

  if (includeGeoJson) {
    return NextResponse.json({
      graphVersion: PILOT_GRAPH_VERSION,
      pilotArea: PILOT_AREA_BOUNDS,
      datasetLabel: "DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION",
      geojson: graphToFeatureCollection(db.nodes, db.segments),
    });
  }

  return NextResponse.json({
    graphVersion: PILOT_GRAPH_VERSION,
    pilotArea: PILOT_AREA_BOUNDS,
    datasetLabel: "DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION",
    attribution: "© OpenStreetMap contributors (ODbL) · PATH Accessibility Graph",
    nodes: db.nodes,
    segments: segmentsWithEval,
  });
}
