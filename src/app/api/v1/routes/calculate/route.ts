import { NextResponse } from "next/server";
import { RouteCalculateRequestSchema } from "@/lib/types/raahi";
import { findNearestNode } from "@/lib/geospatial/geo";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import { cacheRouteResult, readDb } from "@/lib/storage/repository";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = RouteCalculateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const {
    originNodeId,
    destinationNodeId,
    originCoords,
    destinationCoords,
    profileType,
    customConstraints,
  } = parsed.data;

  const db = readDb();
  const resolvedOriginId =
    originNodeId ||
    (originCoords ? findNearestNode(originCoords, db.nodes)?.node.nodeId : undefined);
  const resolvedDestId =
    destinationNodeId ||
    (destinationCoords
      ? findNearestNode(destinationCoords, db.nodes)?.node.nodeId
      : undefined);

  if (!resolvedOriginId || !resolvedDestId) {
    return NextResponse.json(
      { error: "Provide valid originNodeId/destinationNodeId or coordinates." },
      { status: 400 }
    );
  }

  if (resolvedOriginId === resolvedDestId) {
    return NextResponse.json(
      { error: "Origin and destination must be distinct pedestrian nodes." },
      { status: 400 }
    );
  }

  try {
    const result = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: resolvedOriginId,
      destinationNodeId: resolvedDestId,
      profileType,
      customConstraints,
    });
    cacheRouteResult(result);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Route calculation failed." },
      { status: 400 }
    );
  }
}
