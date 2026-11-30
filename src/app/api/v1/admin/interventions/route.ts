import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/security/auth";
import { readDb, writeDb } from "@/lib/storage/repository";
import {
  analyzeNetworkBottlenecks,
  scoreSegmentInterventionPriority,
} from "@/lib/intelligence/city-intelligence";
import type { Intervention } from "@/lib/types/raahi";

const CreateInterventionSchema = z.object({
  segmentId: z.string().min(2).max(80),
  title: z.string().trim().min(5).max(200),
  assignedTo: z.string().trim().max(120).nullable().optional(),
  evidenceReferences: z.array(z.string()).default([]),
});

export async function GET(request: Request) {
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = readDb();
  const network = analyzeNetworkBottlenecks(db.nodes, db.segments);
  const bridgeIds = new Set(network.criticalBridges.map((b) => b.segmentId));

  // Also compute live candidate priorities for unaddressed barrier segments
  const addressedSegIds = new Set(db.interventions.map((i) => i.segmentId));
  const candidatePriorities = db.segments
    .filter(
      (s) =>
        (s.verificationStatus === "VERIFIED_BARRIER" ||
          s.verificationStatus === "TEMPORARILY_BLOCKED" ||
          s.verificationStatus === "REPORTED_UNVERIFIED") &&
        !addressedSegIds.has(s.segmentId)
    )
    .map((segment) => ({
      segmentId: segment.segmentId,
      segmentName: segment.name,
      verificationStatus: segment.verificationStatus,
      priorityBreakdown: scoreSegmentInterventionPriority({
        segment,
        nodes: db.nodes,
        reports: db.reports,
        isCriticalBridge: bridgeIds.has(segment.segmentId),
      }),
    }))
    .sort((a, b) => b.priorityBreakdown.totalScore - a.priorityBreakdown.totalScore);

  return NextResponse.json({
    interventions: db.interventions,
    candidatePriorities,
  });
}

export async function POST(request: Request) {
  const auth = requireRole(request, ["admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateInterventionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = readDb();
  const segment = db.segments.find((s) => s.segmentId === parsed.data.segmentId);
  if (!segment) {
    return NextResponse.json({ error: "Segment not found." }, { status: 404 });
  }

  const network = analyzeNetworkBottlenecks(db.nodes, db.segments);
  const isBridge = network.criticalBridges.some(
    (b) => b.segmentId === segment.segmentId
  );
  const priorityBreakdown = scoreSegmentInterventionPriority({
    segment,
    nodes: db.nodes,
    reports: db.reports,
    isCriticalBridge: isBridge,
  });

  const now = new Date().toISOString();
  const intervention: Intervention = {
    interventionId: `int-${crypto.randomUUID().slice(0, 8)}`,
    segmentId: segment.segmentId,
    title: parsed.data.title,
    priorityBreakdown,
    assignedStatus: "ASSIGNED",
    assignedTo: parsed.data.assignedTo ?? "Unassigned Maintenance Queue",
    evidenceReferences: parsed.data.evidenceReferences,
    resolutionNotes: null,
    createdAt: now,
    updatedAt: now,
    datasetScope: segment.datasetScope,
  };

  db.interventions.unshift(intervention);
  db.auditLogs.push({
    auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: auth.session.userId,
    actorRole: "admin",
    action: "CREATE_INTERVENTION",
    resourceType: "intervention",
    resourceId: intervention.interventionId,
    details: `Created intervention for ${segment.segmentId} (score ${priorityBreakdown.totalScore}).`,
    timestamp: now,
  });
  writeDb(db);

  return NextResponse.json({ intervention }, { status: 201 });
}
