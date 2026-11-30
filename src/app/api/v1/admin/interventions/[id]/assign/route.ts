import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/security/auth";
import { readDb, writeDb } from "@/lib/storage/repository";

const AssignSchema = z.object({
  assignedTo: z.string().trim().min(2).max(120),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const parsed = AssignSchema.safeParse(body);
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

  const now = new Date().toISOString();
  intervention.assignedTo = parsed.data.assignedTo;
  intervention.assignedStatus = "ASSIGNED";
  intervention.updatedAt = now;

  db.auditLogs.push({
    auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: auth.session.userId,
    actorRole: "admin",
    action: "ASSIGN_INTERVENTION",
    resourceType: "intervention",
    resourceId: id,
    details: `Assigned to ${parsed.data.assignedTo}`,
    timestamp: now,
  });
  writeDb(db);

  return NextResponse.json({ intervention });
}
