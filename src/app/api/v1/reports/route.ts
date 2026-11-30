import { NextResponse } from "next/server";
import { CreateReportRequestSchema } from "@/lib/types/raahi";
import {
  checkRateLimit,
  computeContributorFingerprint,
} from "@/lib/security/auth";
import { submitBarrierReport } from "@/lib/evidence/evidence-engine";
import { readDb } from "@/lib/storage/repository";
import { sanitizeImageKey } from "@/lib/security/upload-security";

export async function GET() {
  const db = readDb();
  // Return privacy-minimized public summary without contributor hashes or private image keys
  return NextResponse.json({
    reports: db.reports.map((r) => ({
      reportId: r.reportId,
      segmentId: r.segmentId,
      category: r.category,
      description: r.description,
      status: r.status,
      corroborationCount: r.corroborationCount,
      duplicateOfReportId: r.duplicateOfReportId,
      isTemporary: r.isTemporary,
      expiresAt: r.expiresAt,
      createdAt: r.createdAt,
      hasPhotoEvidence: Boolean(r.imageKey),
      publicImageUrl:
        r.imageKey && r.imageKey.startsWith("pub-")
          ? `/api/v1/evidence/public/${r.imageKey}`
          : null,
      datasetScope: r.datasetScope,
    })),
  });
}

export async function POST(request: Request) {
  const fp = computeContributorFingerprint(request);
  const rl = checkRateLimit(`report:${fp}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before submitting another report." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const safeImageKey = parsed.data.imageKey
    ? sanitizeImageKey(parsed.data.imageKey)
    : null;

  try {
    const result = submitBarrierReport({
      segmentId: parsed.data.segmentId,
      customSegmentName: parsed.data.customSegmentName,
      city: parsed.data.city,
      category: parsed.data.category,
      description: parsed.data.description,
      location: parsed.data.location,
      imageKey: safeImageKey,
      contributorFingerprintHash: fp,
      isTemporary: parsed.data.isTemporary,
      validityHours: parsed.data.validityHours,
      structuredMeasurement: parsed.data.structuredMeasurement ?? null,
      aiAnalysis: parsed.data.aiAnalysis ?? null,
      datasetScope: parsed.data.datasetScope,
    });

    return NextResponse.json(
      {
        reportId: result.report.reportId,
        segmentId: result.report.segmentId,
        observationId: result.observation.observationId,
        status: result.report.status,
        duplicateDetected: result.duplicateDetected,
        duplicateOfReportId: result.report.duplicateOfReportId,
        selfCorroborationBlocked: result.selfCorroborationBlocked,
        trackingUrl: `/report/${result.report.reportId}`,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit report." },
      { status: 400 }
    );
  }
}
