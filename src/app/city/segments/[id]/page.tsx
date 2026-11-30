import Link from "next/link";
import { notFound } from "next/navigation";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { CityNav } from "@/components/CityNav";
import { SegmentStatusBadge } from "@/components/StatusBadge";
import { requireAdminPage } from "@/lib/security/page-guard";
import { readDb } from "@/lib/storage/repository";

export const dynamic = "force-dynamic";

export default async function CitySegmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireAdminPage(`/city/segments/${id}`);
  const db = readDb();
  const segment = db.segments.find((s) => s.segmentId === id);
  if (!segment) notFound();

  const reports = db.reports.filter((r) => r.segmentId === id);
  const observations = db.observations.filter((o) => o.segmentId === id);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <CityNav displayName={session.displayName} />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <Link
          href="/city/segments"
          className="label-caps text-[#0D7377] hover:underline"
        >
          ← ALL SEGMENTS
        </Link>

        <div className="bg-white border border-[#DDDAD1] p-8 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="label-caps text-[#5A626A]">
                {segment.segmentId} · {segment.graphVersion}
              </p>
              <h1 className="text-3xl font-light tracking-tight mt-1">
                {segment.name}
              </h1>
            </div>
            <SegmentStatusBadge status={segment.verificationStatus} />
          </div>
          <p className="text-sm text-[#5A626A]">{segment.notes}</p>
          <div className="grid sm:grid-cols-4 gap-4 pt-4 border-t border-[#DDDAD1] text-sm">
            <div>
              <span className="label-caps text-[10px] text-[#5A626A]">
                SOURCE TYPE
              </span>
              <p className="mt-1">{segment.sourceType}</p>
            </div>
            <div>
              <span className="label-caps text-[10px] text-[#5A626A]">
                DATASET SCOPE
              </span>
              <p className="mt-1">{segment.datasetScope}</p>
            </div>
            <div>
              <span className="label-caps text-[10px] text-[#5A626A]">
                STEPS PRESENT
              </span>
              <p className="mt-1">
                {segment.stepsPresent}
                {segment.stepCount ? ` (${segment.stepCount})` : ""}
              </p>
            </div>
            <div>
              <span className="label-caps text-[10px] text-[#5A626A]">
                OBSERVATIONS
              </span>
              <p className="mt-1">{observations.length} linked</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#DDDAD1] p-8 space-y-4">
          <h2 className="text-2xl font-light">Linked Barrier Reports ({reports.length})</h2>
          {reports.length === 0 ? (
            <p className="text-sm text-[#5A626A]">No reports on this segment.</p>
          ) : (
            <ul className="divide-y divide-[#DDDAD1] text-sm">
              {reports.map((r) => (
                <li key={r.reportId} className="py-3 flex justify-between gap-4">
                  <span>
                    <strong>{r.reportId}</strong>: {r.description}
                  </span>
                  <Link
                    href="/city/reports"
                    className="label-caps text-[#0D7377] hover:underline shrink-0"
                  >
                    Moderate →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
