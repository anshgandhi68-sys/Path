import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_EVIDENCE_BYTES,
} from "@/lib/security/upload-security";
import { checkRateLimit, computeContributorFingerprint } from "@/lib/security/auth";

const UploadUrlRequestSchema = z.object({
  mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_EVIDENCE_BYTES),
  consentGiven: z.literal(true),
});

export async function POST(request: Request) {
  const fp = computeContributorFingerprint(request);
  const rl = checkRateLimit(`upload-url:${fp}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for evidence upload requests." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = UploadUrlRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const uploadToken = crypto.randomUUID();
  return NextResponse.json({
    uploadMode: process.env.RAAHI_S3_BUCKET ? "s3_presigned" : "private_local_endpoint",
    uploadUrl: "/api/v1/evidence/upload",
    uploadToken,
    maxBytes: MAX_EVIDENCE_BYTES,
    allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES,
    expiresInSeconds: 300,
  });
}
