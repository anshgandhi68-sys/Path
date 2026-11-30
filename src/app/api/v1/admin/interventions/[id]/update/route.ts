import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/security/auth";
import { readDb, writeDb } from "@/lib/storage/repository";
import { INTERVENTION_STATUSES } from "@/lib/types/raahi";
import { canTransitionInterventionToResolved } from "@/lib/intelligence/city-intelligence";

const UpdateInterventionSchema = z.object({
  assignedStatus: z.enum(INTERVENTION_STATUSES),
  resolutionNotes: z.string().trim().max(500).optional(),
  evidenceReferences: z.array(z.string()).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = UpdateInterventionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const db = readDb();
  const intervention = db.interventions.find((i) => i.interventionId === id);
  if (!intervention) {
    return NextResponse.json({ error: "Intervention not found." }, { status: 404 });
  }

  if (
    parsed.data.assignedStatus === "RESOLVED" &&
    !canTransitionInterventionToResolved(
      intervention,
      parsed.data.evidenceReferences
    )
  ) {
    return NextResponse.json(
      {
        error:
          "Supporting improvement evidence reference is required before marking an intervention RESOLVED.",
      },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  intervention.assignedStatus = parsed.data.assignedStatus;
  if (parsed.data.resolutionNotes) {
    intervention.resolutionNotes = parsed.data.resolutionNotes;
  }
  if (parsed.data.evidenceReferences?.length) {
    intervention.evidenceReferences = Array.from(
      new Set([
        ...intervention.evidenceReferences,
        ...parsed.data.evidenceReferences,
      ])
    );
  }
  intervention.updatedAt = now;

  // When resolved with verified improvement evidence, mark segment accessible pending audit details
  if (parsed.data.assignedStatus === "RESOLVED") {
    const seg = db.segments.find((s) => s.segmentId === intervention.segmentId);
    if (seg) {
      seg.verificationStatus = "VERIFIED_ACCESSIBLE";
      seg.obstructionStatus = "clear";
      seg.obstructionExpiresAt = null;
      seg.lastObservedAt = now;
    }
  }

  db.auditLogs.push({
    auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: auth.session.userId,
    actorRole: auth.session.role === "admin" ? "admin" : "moderator",
    action: "UPDATE_INTERVENTION_STATUS",
    resourceType: "intervention",
    resourceId: id,
    details: `Status -> ${parsed.data.assignedStatus}`,
    timestamp: now,
  });
  writeDb(db);

  return NextResponse.json({ intervention });
}
