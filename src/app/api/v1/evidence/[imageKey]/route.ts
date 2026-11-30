import { NextResponse } from "next/server";
import { requireRole } from "@/lib/security/auth";
import { sanitizeImageKey } from "@/lib/security/upload-security";
import { readPrivateEvidenceImage } from "@/lib/storage/repository";

export async function GET(
  request: Request,
  context: { params: Promise<{ imageKey: string }> }
) {
  // Private evidence images are NEVER publicly exposed by default
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json(
      { error: "Private evidence images require authorized moderator or administrator access." },
      { status: auth.status === 401 ? 403 : auth.status }
    );
  }

  const { imageKey } = await context.params;
  const safeKey = sanitizeImageKey(imageKey);
  if (!safeKey) {
    return NextResponse.json({ error: "Invalid image key." }, { status: 400 });
  }

  const buf = readPrivateEvidenceImage(safeKey);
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
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
