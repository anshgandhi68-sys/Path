import { NextResponse } from "next/server";
import { requireRole } from "@/lib/security/auth";
import { readDb } from "@/lib/storage/repository";
import { analyzeNetworkBottlenecks } from "@/lib/intelligence/city-intelligence";
import { MOBILITY_PROFILE_TYPES, type MobilityProfileType } from "@/lib/types/raahi";

export async function GET(request: Request) {
  const auth = requireRole(request, ["admin", "moderator"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const profileParam = url.searchParams.get("profile") as MobilityProfileType | null;
  const profileType: MobilityProfileType =
    profileParam && MOBILITY_PROFILE_TYPES.includes(profileParam)
      ? profileParam
      : "manual_wheelchair";

  const db = readDb();
  const network = analyzeNetworkBottlenecks(db.nodes, db.segments, profileType);

  const pendingReportsCount = db.reports.filter(
    (r) =>
      r.status === "SUBMITTED" ||
      r.status === "UNDER_REVIEW" ||
      r.status === "COMMUNITY_CORROBORATED"
  ).length;

  return NextResponse.json({
    actor: auth.session,
    profileAnalyzed: profileType,
    network,
    pendingReportsCount,
    totalReportsCount: db.reports.length,
    interventionsCount: db.interventions.length,
    datasetLabel: "DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION",
  });
}
