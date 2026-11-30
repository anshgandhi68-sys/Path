import { NextResponse } from "next/server";
import { readDb } from "@/lib/storage/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ segmentId: string }> }
) {
  const { segmentId } = await context.params;
  const db = readDb();
  const segment = db.segments.find((s) => s.segmentId === segmentId);
  if (!segment) {
    return NextResponse.json({ error: "Segment not found." }, { status: 404 });
  }

  const observations = db.observations.filter((o) => o.segmentId === segmentId);
  const reports = db.reports
    .filter((r) => r.segmentId === segmentId)
    .map((r) => ({
      reportId: r.reportId,
      category: r.category,
      description: r.description,
      status: r.status,
      corroborationCount: r.corroborationCount,
      isTemporary: r.isTemporary,
      expiresAt: r.expiresAt,
      createdAt: r.createdAt,
      datasetScope: r.datasetScope,
      // Never expose contributorFingerprintHash or private imageKey directly to public
    }));

  const interventions = db.interventions.filter((i) => i.segmentId === segmentId);

  return NextResponse.json({
    segment,
    observationsCount: observations.length,
    reports,
    interventions,
  });
}
