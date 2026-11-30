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
  const latestVerification = db.verifications.find((v) => v.reportId === reportId);
  return NextResponse.json({
    reportId: report.reportId,
    status: report.status,
    corroborationCount: report.corroborationCount,
    duplicateOfReportId: report.duplicateOfReportId,
    latestDecision: latestVerification ?? null,
    updatedAt: latestVerification?.timestamp ?? report.createdAt,
  });
}
