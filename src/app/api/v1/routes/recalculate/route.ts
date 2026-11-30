import { NextResponse } from "next/server";
import { z } from "zod";
import { MOBILITY_PROFILE_TYPES, MobilityConstraintsSchema } from "@/lib/types/raahi";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import { cacheRouteResult, getCachedRouteResult, readDb } from "@/lib/storage/repository";

const RecalculateSchema = z.object({
  routeId: z.string().optional(),
  originNodeId: z.string().optional(),
  destinationNodeId: z.string().optional(),
  profileType: z.enum(MOBILITY_PROFILE_TYPES).optional(),
  customConstraints: MobilityConstraintsSchema.partial().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = RecalculateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const cached = parsed.data.routeId
    ? getCachedRouteResult(parsed.data.routeId)
    : null;

  const originNodeId = parsed.data.originNodeId ?? cached?.originNode.nodeId;
  const destinationNodeId =
    parsed.data.destinationNodeId ?? cached?.destinationNode.nodeId;
  const profileType =
    parsed.data.profileType ?? cached?.profileType ?? "manual_wheelchair";

  if (!originNodeId || !destinationNodeId) {
    return NextResponse.json(
      { error: "Origin and destination are required to recalculate." },
      { status: 400 }
    );
  }

  const db = readDb();
  const recalculated = calculateContinuityRoutes({
    nodes: db.nodes,
    segments: db.segments,
    originNodeId,
    destinationNodeId,
    profileType,
    customConstraints: parsed.data.customConstraints ?? cached?.constraintsUsed,
  });
  cacheRouteResult(recalculated);
  return NextResponse.json(recalculated);
}
