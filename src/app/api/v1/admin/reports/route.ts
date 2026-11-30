import { NextResponse } from "next/server";
import { requireRole } from "@/lib/security/auth";
import { readDb } from "@/lib/storage/repository";

export async function GET(request: Request) {
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = readDb();
  const segmentLookup = new Map(db.segments.map((s) => [s.segmentId, s]));

  return NextResponse.json({
    reports: db.reports.map((r) => ({
      ...r,
      segmentName: segmentLookup.get(r.segmentId)?.name ?? r.segmentId,
      segmentStatus:
        segmentLookup.get(r.segmentId)?.verificationStatus ?? "UNKNOWN",
      privateImageEndpoint: r.imageKey
        ? r.imageKey.startsWith("pub-")
          ? `/api/v1/evidence/public/${r.imageKey}`
          : `/api/v1/evidence/${r.imageKey}`
        : null,
    })),
  });
}
