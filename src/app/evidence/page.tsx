import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PathLogo } from "@/components/PathLogo";
import { readDb } from "@/lib/storage/repository";
import { EvidenceStatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default function EvidenceDirectoryPage() {
  const db = readDb();
  const segLookup = new Map(db.segments.map((s) => [s.segmentId, s.name]));

  const publicPhotoReports = db.reports.filter(
    (r) => r.imageKey && r.imageKey.startsWith("pub-")
  );
  const segmentPhotos = db.segments.flatMap((s) =>
    (s.photoKeys ?? []).map((key) => ({
      key,
      segmentId: s.segmentId,
      segmentName: s.name,
    }))
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DDDAD1] pb-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <PathLogo size={20} variant="dark" markOnly />
              <span className="label-caps text-[#027E90]">
                PATH VISION · STREET EVIDENCE GALLERY
              </span>
            </div>
            <h1 className="text-4xl font-light tracking-tight">
              Field photographs & barrier submissions.
            </h1>
            <p className="text-sm text-[#5A626A]">
              Any photograph you paste (`Cmd+V` / `Ctrl+V`) or upload in Report
              or Segment Detail appears live below.
            </p>
          </div>
          <Link
            href="/report"
            className="px-6 py-3 rounded-full bg-[#0E1621] text-white label-caps hover:bg-[#0D7377]"
          >
            + Add / Paste Street Photo
          </Link>
        </div>

        {/* Live Photo Wall */}
        <section className="space-y-4">
          <h2 className="text-2xl font-light tracking-tight">
            Uploaded Street Photographs ({publicPhotoReports.length + segmentPhotos.length})
          </h2>
          {publicPhotoReports.length === 0 && segmentPhotos.length === 0 ? (
            <div className="bg-white border border-[#DDDAD1] p-8 text-sm text-[#5A626A] flex flex-wrap items-center justify-between gap-4">
              <span>
                No community street photographs uploaded yet. Paste or drop an
                image on any barrier report or segment page to publish it here.
              </span>
              <Link
                href="/report"
                className="label-caps text-[#0D7377] hover:underline"
              >
                Upload or Paste First Photo →
              </Link>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {publicPhotoReports.map((r) => (
                <Link
                  key={r.reportId}
                  href={`/report/${r.reportId}`}
                  className="group bg-white border border-[#DDDAD1] overflow-hidden flex flex-col"
                >
                  <div className="h-56 overflow-hidden bg-[#ECEAE3]">
                    <img
                      src={`/api/v1/evidence/public/${r.imageKey}`}
                      alt={r.description}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="label-caps text-[10px] text-[#0D7377]">
                        {r.category.replace(/_/g, " ")}
                      </span>
                      <EvidenceStatusBadge status={r.status} />
                    </div>
                    <p className="text-sm font-medium">
                      {segLookup.get(r.segmentId) ?? r.segmentId}
                    </p>
                    <p className="text-xs text-[#5A626A] line-clamp-2">
                      {r.description}
                    </p>
                  </div>
                </Link>
              ))}
              {segmentPhotos
                .filter(
                  (sp) => !publicPhotoReports.some((r) => r.imageKey === sp.key)
                )
                .map((sp) => (
                  <Link
                    key={sp.key}
                    href={`/navigate/segment/${sp.segmentId}`}
                    className="group bg-white border border-[#DDDAD1] overflow-hidden flex flex-col"
                  >
                    <div className="h-56 overflow-hidden bg-[#ECEAE3]">
                      <img
                        src={`/api/v1/evidence/public/${sp.key}`}
                        alt={`Street photo on ${sp.segmentName}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <span className="label-caps text-[10px] text-[#0D7377]">
                        SEGMENT PHOTO
                      </span>
                      <p className="text-sm font-medium">{sp.segmentName}</p>
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </section>

        {/* All Reports Ledger */}
        <section className="space-y-4">
          <h2 className="text-2xl font-light tracking-tight">
            All Barrier Evidence Reports ({db.reports.length})
          </h2>
          <div className="bg-white border border-[#DDDAD1] divide-y divide-[#DDDAD1]">
            {db.reports.map((r) => (
              <div
                key={r.reportId}
                className="p-6 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="label-caps text-[#5A626A]">
                      {r.reportId}
                    </span>
                    <EvidenceStatusBadge status={r.status} />
                  </div>
                  <h3 className="text-lg font-medium">
                    {segLookup.get(r.segmentId) ?? r.segmentId} —{" "}
                    {r.category.replace(/_/g, " ")}
                  </h3>
                  <p className="text-sm text-[#5A626A]">{r.description}</p>
                  <p className="text-xs text-[#5A626A]">
                    Observed {r.createdAt.slice(0, 10)} · Independent
                    corroborations: {r.corroborationCount}
                  </p>
                </div>
                <Link
                  href={`/report/${r.reportId}`}
                  className="label-caps text-[#0D7377] hover:underline"
                >
                  View Status →
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>
      <RaahiFooter />
    </div>
  );
}
