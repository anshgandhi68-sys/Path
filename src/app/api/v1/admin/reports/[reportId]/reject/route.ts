import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/security/auth";
import { reviewBarrierReport } from "@/lib/evidence/evidence-engine";

const RejectSchema = z.object({
  notes: z.string().trim().min(3).max(500),
  decision: z.enum(["REJECTED", "NEEDS_MORE_EVIDENCE"]).default("REJECTED"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ reportId: string }> }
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

  const parsed = RejectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide rejection notes (min 3 chars).", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { reportId } = await context.params;
  try {
    const result = reviewBarrierReport({
      reportId,
      administratorId: auth.session.userId,
      decision: parsed.data.decision,
      notes: parsed.data.notes,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed." },
      { status: 404 }
    );
  }
}
