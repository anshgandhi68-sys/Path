import { NextResponse } from "next/server";
import { requireRole } from "@/lib/security/auth";
import { readDb } from "@/lib/storage/repository";

export async function GET(request: Request) {
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = readDb();
  return NextResponse.json({
    auditLogs: [...db.auditLogs].reverse().slice(0, 150),
    verifications: db.verifications.slice(0, 100),
  });
}
