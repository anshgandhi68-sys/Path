import { NextResponse } from "next/server";
import {
  BARRIER_CATEGORIES,
  type BarrierCategory,
} from "@/lib/types/raahi";
import { validateEvidenceImage } from "@/lib/security/upload-security";
import { checkRateLimit, computeContributorFingerprint } from "@/lib/security/auth";
import { storePrivateEvidenceImage } from "@/lib/storage/repository";
import { getVisionAdapter } from "@/lib/vision/vision-adapter";

export async function POST(request: Request) {
  const fp = computeContributorFingerprint(request);
  const rl = checkRateLimit(`upload:${fp}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for image uploads." },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Multipart form-data with 'file' field is required." },
      { status: 400 }
    );
  }

  const consent = formData.get("consentGiven");
  if (consent !== "true") {
    return NextResponse.json(
      { error: "Explicit user consent is required before uploading photographs." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateEvidenceImage(bytes, file.type || null);
  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: validation.status }
    );
  }

  const visibilityRaw = formData.get("visibility")?.toString();
  const visibility: "private" | "public_evidence" =
    visibilityRaw === "public_evidence" ? "public_evidence" : "private";

  const imageKey = storePrivateEvidenceImage(
    bytes,
    validation.extension,
    visibility
  );

  const hintRaw = formData.get("categoryHint")?.toString();
  const userHintCategory: BarrierCategory | undefined =
    hintRaw && BARRIER_CATEGORIES.includes(hintRaw as BarrierCategory)
      ? (hintRaw as BarrierCategory)
      : undefined;
  const segmentName = formData.get("segmentName")?.toString();

  const vision = getVisionAdapter();
  const aiAnalysis = await vision.analyze({
    imageBytes: bytes,
    mimeType: validation.mime,
    userHintCategory,
    segmentName,
  });

  return NextResponse.json(
    {
      imageKey,
      mimeType: validation.mime,
      sizeBytes: bytes.byteLength,
      storageVisibility: visibility,
      publicUrl:
        visibility === "public_evidence"
          ? `/api/v1/evidence/public/${imageKey}`
          : null,
      aiAnalysis,
    },
    { status: 201 }
  );
}
