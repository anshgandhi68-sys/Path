import Link from "next/link";
import { notFound } from "next/navigation";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { readDb } from "@/lib/storage/repository";
import {
  EvidenceStatusBadge,
  SegmentStatusBadge,
} from "@/components/StatusBadge";
import { SegmentPhotoUploader } from "@/components/SegmentPhotoUploader";

export const dynamic = "force-dynamic";

export default async function SegmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = readDb();
  const segment = db.segments.find((s) => s.segmentId === id);
  if (!segment) notFound();

  const reports = db.reports.filter((r) => r.segmentId === id);
  const publicPhotos = Array.from(
    new Set([
      ...(segment.photoKeys ?? []),
      ...reports
        .map((r) => r.imageKey)
        .filter((k): k is string => Boolean(k && k.startsWith("pub-"))),
    ])
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <Link
          href="/navigate"
          className="label-caps text-[#0D7377] hover:underline"
        >
          ← BACK TO PATH NAVIGATE
        </Link>

        <div className="bg-white border border-[#DDDAD1] p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="label-caps text-[#5A626A]">
                SEGMENT ID: {segment.segmentId} · OSM: {segment.osmWayId ?? "N/A"}
              </p>
              <h1 className="text-3xl font-light tracking-tight">
                {segment.name}
              </h1>
            </div>
            <SegmentStatusBadge status={segment.verificationStatus} />
          </div>

          <p className="text-[15px] text-[#5A626A] leading-relaxed">
            {segment.notes}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-4 border-t border-[#DDDAD1] text-sm">
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">LENGTH</p>
              <p className="text-lg font-light mt-1">
                {segment.segmentLength} m
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                MEASURED WIDTH
              </p>
              <p className="text-lg font-light mt-1">
                {segment.measuredWidth !== null
                  ? `${segment.measuredWidth} m`
                  : "UNKNOWN"}
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                MEASURED INCLINE
              </p>
              <p className="text-lg font-light mt-1">
                {segment.measuredIncline !== null
                  ? `${segment.measuredIncline}%`
                  : "UNKNOWN"}
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                STEPS PRESENT
              </p>
              <p className="text-lg font-light mt-1">
                {segment.stepsPresent === "yes"
                  ? `Yes (${segment.stepCount ?? "count unmeasured"})`
                  : segment.stepsPresent}
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">SURFACE</p>
              <p className="text-lg font-light mt-1">{segment.surface}</p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">KERB RAMP</p>
              <p className="text-lg font-light mt-1">
                {segment.kerbRampAvailable}
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                CONFIDENCE SCORE
              </p>
              <p className="text-lg font-light mt-1">
                {Math.round(segment.evidenceConfidence * 100)}% (formula)
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                LAST OBSERVED
              </p>
              <p className="text-lg font-light mt-1">
                {segment.lastObservedAt
                  ? segment.lastObservedAt.slice(0, 10)
                  : "Never"}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DDDAD1] flex flex-wrap gap-3">
            <Link
              href={`/report?segmentId=${segment.segmentId}`}
              className="px-5 py-2.5 rounded-full bg-[#0E1621] text-white label-caps hover:bg-[#B91C1C] transition-colors"
            >
              Report New Barrier Here
            </Link>
            <Link
              href={`/survey?segmentId=${segment.segmentId}`}
              className="px-5 py-2.5 rounded-full border border-[#DDDAD1] bg-white label-caps hover:border-[#0D7377]"
            >
              Submit Field Audit
            </Link>
          </div>
        </div>

        {/* Live Street Evidence Photographs + Instant Paste/Upload */}
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#DDDAD1] p-8 space-y-4">
            <h2 className="text-2xl font-light tracking-tight">
              Street Photographs ({publicPhotos.length})
            </h2>
            {publicPhotos.length === 0 ? (
              <p className="text-sm text-[#5A626A]">
                No public street photographs attached to this corridor yet.
                Paste or drop one on the right to add live visual evidence.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {publicPhotos.map((key) => (
                  <div
                    key={key}
                    className="group border border-[#DDDAD1] overflow-hidden bg-[#ECEAE3]"
                  >
                    <img
                      src={`/api/v1/evidence/public/${key}`}
                      alt={`Street evidence for ${segment.name}`}
                      className="w-full h-52 object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <SegmentPhotoUploader
              segmentId={segment.segmentId}
              segmentName={segment.name}
            />
          </div>
        </section>

        <section className="bg-white border border-[#DDDAD1] p-8 space-y-4">
          <h2 className="text-2xl font-light tracking-tight">
            Linked Evidence & Reports ({reports.length})
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-[#5A626A]">
              No barrier reports linked to this segment.
            </p>
          ) : (
            <ul className="divide-y divide-[#DDDAD1]">
              {reports.map((r) => (
                <li
                  key={r.reportId}
                  className="py-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-medium text-sm">
                        {r.category.replace(/_/g, " ")}
                      </span>
                      <EvidenceStatusBadge status={r.status} />
                    </div>
                    <p className="text-sm text-[#5A626A]">{r.description}</p>
                    <p className="text-xs text-[#5A626A]">
                      Submitted {r.createdAt.slice(0, 10)} · Corroborations:{" "}
                      {r.corroborationCount}
                    </p>
                  </div>
                  <Link
                    href={`/report/${r.reportId}`}
                    className="label-caps text-[#0D7377] hover:underline"
                  >
                    Track Report →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <RaahiFooter />
    </div>
  );
}
