import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/security/auth";
import { reviewBarrierReport } from "@/lib/evidence/evidence-engine";
import { DATA_STATES } from "@/lib/types/raahi";

const VerifySchema = z.object({
  notes: z.string().trim().min(2).max(500).default("Verified by administrator."),
  appliedSegmentState: z.enum(DATA_STATES).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
) {
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { reportId } = await context.params;
  try {
    const result = reviewBarrierReport({
      reportId,
      administratorId: auth.session.userId,
      decision: "VERIFIED",
      notes: parsed.data.notes,
      appliedSegmentState: parsed.data.appliedSegmentState,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed." },
      { status: 404 }
    );
  }
}
