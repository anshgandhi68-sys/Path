import { NextResponse } from "next/server";
import { readDb } from "@/lib/storage/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ reportId: string }> }
) {
  const { reportId } = await context.params;
  const db = readDb();
  const report = db.reports.find((r) => r.reportId === reportId);
  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const segment = db.segments.find((s) => s.segmentId === report.segmentId);
  const verifications = db.verifications.filter((v) => v.reportId === reportId);

  return NextResponse.json({
    reportId: report.reportId,
    segmentId: report.segmentId,
    segmentName: segment?.name ?? report.segmentId,
    segmentVerificationStatus: segment?.verificationStatus ?? "UNKNOWN",
    category: report.category,
    description: report.description,
    status: report.status,
    corroborationCount: report.corroborationCount,
    duplicateOfReportId: report.duplicateOfReportId,
    isTemporary: report.isTemporary,
    expiresAt: report.expiresAt,
    createdAt: report.createdAt,
    hasPhotoEvidence: Boolean(report.imageKey),
    publicImageUrl:
      report.imageKey && report.imageKey.startsWith("pub-")
        ? `/api/v1/evidence/public/${report.imageKey}`
        : null,
    aiAnalysis: report.aiAnalysis,
    structuredMeasurement: report.structuredMeasurement,
    datasetScope: report.datasetScope,
    verifications,
  });
}
