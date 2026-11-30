import { NextResponse } from "next/server";
import { PILOT_AREA_BOUNDS, PILOT_GRAPH_VERSION } from "@/lib/geospatial/pilot-graph";
import { readDb } from "@/lib/storage/repository";

export async function GET() {
  const db = readDb();
  return NextResponse.json({
    status: "ok",
    service: "raahi-continuity-engine",
    graphVersion: PILOT_GRAPH_VERSION,
    pilotArea: PILOT_AREA_BOUNDS.name,
    nodeCount: db.nodes.length,
    segmentCount: db.segments.length,
    aiProvider:
      process.env.RAAHI_ENABLE_BEDROCK === "true"
        ? "amazon-bedrock-ap-south-1"
        : "manual-fallback",
    timestamp: new Date().toISOString(),
  });
}
