import { NextResponse } from "next/server";
import { z } from "zod";
import { readDb, writeDb } from "@/lib/storage/repository";
import { sanitizeImageKey } from "@/lib/security/upload-security";

const AttachPhotoSchema = z.object({
  imageKey: z.string().min(5).max(200),
  caption: z.string().trim().max(240).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ segmentId: string }> }
) {
  const { segmentId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = AttachPhotoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid photo payload." }, { status: 400 });
  }

  const safeKey = sanitizeImageKey(parsed.data.imageKey);
  if (!safeKey || !safeKey.startsWith("pub-")) {
    return NextResponse.json(
      { error: "Only public street evidence images (pub-*) can be attached to segment galleries." },
      { status: 400 }
    );
  }

  const db = readDb();
  const seg = db.segments.find((s) => s.segmentId === segmentId);
  if (!seg) {
    return NextResponse.json({ error: "Segment not found." }, { status: 404 });
  }

  seg.photoKeys = Array.from(new Set([...(seg.photoKeys ?? []), safeKey]));
  if (parsed.data.caption) {
    seg.notes = `${seg.notes} · Photo note: ${parsed.data.caption}`;
  }
  seg.lastObservedAt = new Date().toISOString();
  writeDb(db);

  return NextResponse.json({
    segmentId: seg.segmentId,
    photoKeys: seg.photoKeys,
    publicUrl: `/api/v1/evidence/public/${safeKey}`,
  });
}
