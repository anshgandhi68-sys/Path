import { NextResponse } from "next/server";
import { z } from "zod";
import {
  MOBILITY_PROFILE_TYPES,
  MobilityConstraintsSchema,
} from "@/lib/types/raahi";
import { readDb, writeDb } from "@/lib/storage/repository";

const UpdateProfileSchema = z.object({
  profileType: z.enum(MOBILITY_PROFILE_TYPES),
  configurableConstraints: MobilityConstraintsSchema,
});

export async function GET() {
  const db = readDb();
  return NextResponse.json({ profiles: db.profiles });
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = readDb();
  const existing = db.profiles[parsed.data.profileType];
  if (!existing) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }

  existing.configurableConstraints = parsed.data.configurableConstraints;
  existing.updatedAt = new Date().toISOString();
  writeDb(db);

  return NextResponse.json({ profile: existing });
}
