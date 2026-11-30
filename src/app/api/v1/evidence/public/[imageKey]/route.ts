import { NextResponse } from "next/server";
import { sanitizeImageKey } from "@/lib/security/upload-security";
import { readPublicEvidenceImage } from "@/lib/storage/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ imageKey: string }> }
) {
  const { imageKey } = await context.params;
  const safeKey = sanitizeImageKey(imageKey);
  if (!safeKey) {
    return NextResponse.json({ error: "Invalid image key." }, { status: 400 });
  }

  // Strictly block private ev-* images from public access
  if (!safeKey.startsWith("pub-")) {
    return NextResponse.json(
      { error: "This image is private and requires moderator authentication." },
      { status: 403 }
    );
  }

  const buf = readPublicEvidenceImage(safeKey);
  if (!buf) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const ext = safeKey.split(".").pop();
  const contentType =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
