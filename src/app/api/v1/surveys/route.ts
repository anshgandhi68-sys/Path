import { NextResponse } from "next/server";
import { CreateSurveyRequestSchema } from "@/lib/types/raahi";
import {
  checkRateLimit,
  computeContributorFingerprint,
} from "@/lib/security/auth";
import { submitFieldSurvey } from "@/lib/evidence/evidence-engine";
import { sanitizeImageKey } from "@/lib/security/upload-security";

export async function POST(request: Request) {
  const fp = computeContributorFingerprint(request);
  const rl = checkRateLimit(`survey:${fp}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateSurveyRequestSchema.safeParse(body);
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
    const { observation } = submitFieldSurvey({
      segmentId: parsed.data.segmentId,
      coordinates: parsed.data.coordinates,
      direction: parsed.data.direction,
      notes: parsed.data.notes,
      imageKey: safeImageKey,
      contributorFingerprintHash: fp,
      measurement: parsed.data.measurement,
      datasetScope: parsed.data.datasetScope,
    });
    return NextResponse.json({ observation }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save survey." },
      { status: 400 }
    );
  }
}
