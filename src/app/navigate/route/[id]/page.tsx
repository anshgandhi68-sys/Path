import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { getCachedRouteResult } from "@/lib/storage/repository";
import { SegmentStatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function RouteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cached = getCachedRouteResult(id);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <Link
          href="/navigate"
          className="label-caps text-[#0D7377] hover:underline"
        >
          ← BACK TO RAAHI NAVIGATE
        </Link>

        {!cached ? (
          <div className="bg-white border border-[#DDDAD1] p-8 space-y-3">
            <h1 className="text-2xl font-light">
              Route snapshot expired or not retained
            </h1>
            <p className="text-sm text-[#5A626A]">
              Per RAAHI privacy rules, personal route histories are not stored
              permanently on servers. Recalculate a route in RAAHI Navigate to
              inspect live segments.
            </p>
            <Link
              href="/navigate"
              className="inline-block mt-2 px-5 py-2.5 rounded-full bg-[#0E1621] text-white label-caps"
            >
              Calculate New Route
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-white border border-[#DDDAD1] p-8 space-y-3">
              <p className="label-caps text-[#0D7377]">
                ROUTE SNAPSHOT · {cached.profileType.replace("_", " ")}
              </p>
              <h1 className="text-3xl font-light tracking-tight">
                {cached.originNode.label} → {cached.destinationNode.label}
              </h1>
              <p className="text-sm text-[#5A626A]">{cached.primaryMessage}</p>
            </div>

            {(cached.recommendedRoute ?? cached.alternativeRoutes[0])?.segments.map(
              ({ segment, evaluation }, idx) => (
                <div
                  key={segment.segmentId}
                  className="bg-white border border-[#DDDAD1] p-6 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="label-caps text-[#5A626A]">
                        SEGMENT 0{idx + 1}
                      </span>
                      <h2 className="text-lg font-medium">{segment.name}</h2>
                      <SegmentStatusBadge status={evaluation.effectiveStatus} />
                    </div>
                    <p className="text-xs text-[#5A626A]">
                      {segment.segmentLength}m · Surface: {segment.surface} ·
                      Width:{" "}
                      {segment.measuredWidth !== null
                        ? `${segment.measuredWidth}m`
                        : "UNKNOWN"}{" "}
                      · Incline:{" "}
                      {segment.measuredIncline !== null
                        ? `${segment.measuredIncline}%`
                        : "UNKNOWN"}
                    </p>
                  </div>
                  <Link
                    href={`/navigate/segment/${segment.segmentId}`}
                    className="label-caps text-[#0D7377] hover:underline"
                  >
                    Inspect Evidence →
                  </Link>
                </div>
              )
            )}
          </div>
        )}
      </main>
      <RaahiFooter />
    </div>
  );
}
