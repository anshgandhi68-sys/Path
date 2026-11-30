import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { readDb } from "@/lib/storage/repository";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import { MOBILITY_PROFILE_TYPES, type MobilityProfileType } from "@/lib/types/raahi";
import { SegmentStatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function NavigateResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ origin?: string; dest?: string; profile?: string }>;
}) {
  const sp = await searchParams;
  const db = readDb();
  const origin = sp.origin && db.nodes.some((n) => n.nodeId === sp.origin)
    ? sp.origin
    : "node-main-gate";
  const dest = sp.dest && db.nodes.some((n) => n.nodeId === sp.dest)
    ? sp.dest
    : "node-infinite-east";
  const profile: MobilityProfileType =
    sp.profile && MOBILITY_PROFILE_TYPES.includes(sp.profile as MobilityProfileType)
      ? (sp.profile as MobilityProfileType)
      : "manual_wheelchair";

  const result = calculateContinuityRoutes({
    nodes: db.nodes,
    segments: db.segments,
    originNodeId: origin,
    destinationNodeId: dest,
    profileType: profile,
  });

  const allRoutes = [
    ...(result.recommendedRoute ? [result.recommendedRoute] : []),
    ...result.alternativeRoutes,
    ...result.disqualifiedShorterRoutes,
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDDAD1] pb-6">
          <div>
            <p className="label-caps text-[#0D7377]">ROUTE COMPARISON</p>
            <h1 className="text-3xl sm:text-4xl font-light tracking-tight mt-2">
              {result.originNode.label} to {result.destinationNode.label}
            </h1>
            <p className="text-sm text-[#5A626A] mt-1">
              Profile: {profile.replace("_", " ")} · {result.primaryMessage}
            </p>
          </div>
          <Link
            href="/navigate"
            className="px-5 py-2.5 rounded-full bg-[#0E1621] text-white label-caps hover:bg-[#0D7377]"
          >
            Open Interactive Map
          </Link>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {allRoutes.map((r) => (
            <div
              key={r.routeId}
              className="bg-white border border-[#DDDAD1] p-6 space-y-4"
            >
              <p className="label-caps text-[11px] text-[#5A626A]">
                {r.classification.replace(/_/g, " ")}
              </p>
              <h2 className="text-xl font-light">{r.label}</h2>
              <p className="text-sm text-[#5A626A]">{r.explanationSummary}</p>
              <div className="grid grid-cols-2 gap-3 text-sm pt-3 border-t border-[#DDDAD1]">
                <div>
                  <span className="label-caps text-[10px] text-[#5A626A]">
                    DISTANCE
                  </span>
                  <p className="text-lg font-light">{r.totalDistanceMeters} m</p>
                </div>
                <div>
                  <span className="label-caps text-[10px] text-[#5A626A]">
                    VERIFIED
                  </span>
                  <p className="text-lg font-light text-[#0D7377]">
                    {r.verifiedLengthMeters} m
                  </p>
                </div>
              </div>
              <div className="space-y-1.5 pt-2">
                {r.segments.map(({ segment, evaluation }) => (
                  <div
                    key={segment.segmentId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <Link
                      href={`/navigate/segment/${segment.segmentId}`}
                      className="underline hover:text-[#0D7377] truncate"
                    >
                      {segment.name}
                    </Link>
                    <SegmentStatusBadge status={evaluation.effectiveStatus} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
