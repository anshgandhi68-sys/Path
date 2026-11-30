import Link from "next/link";
import { notFound } from "next/navigation";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { readDb } from "@/lib/storage/repository";
import {
  EvidenceStatusBadge,
  SegmentStatusBadge,
} from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function ReportTrackingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = readDb();
  const report = db.reports.find((r) => r.reportId === id);
  if (!report) notFound();

  const segment = db.segments.find((s) => s.segmentId === report.segmentId);
  const verifications = db.verifications.filter((v) => v.reportId === id);
  const isPublicPhoto = Boolean(report.imageKey?.startsWith("pub-"));

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <Link href="/evidence" className="label-caps text-[#0D7377] hover:underline">
          ← ALL EVIDENCE SUBMISSIONS
        </Link>

        <div className="bg-white border border-[#DDDAD1] p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="label-caps text-[#5A626A]">
                TRACKING ID: {report.reportId}
              </p>
              <h1 className="text-3xl font-light tracking-tight">
                {report.category.replace(/_/g, " ")}
              </h1>
            </div>
            <EvidenceStatusBadge status={report.status} />
          </div>

          <p className="text-[15px] text-[#0E1621] leading-relaxed">
            {report.description}
          </p>

          {isPublicPhoto && report.imageKey && (
            <div className="border border-[#DDDAD1] overflow-hidden bg-[#ECEAE3] max-w-lg">
              <img
                src={`/api/v1/evidence/public/${report.imageKey}`}
                alt={`Evidence photograph for ${report.reportId}`}
                className="w-full max-h-80 object-cover"
              />
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[#DDDAD1] text-sm">
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                LINKED SEGMENT
              </p>
              <Link
                href={`/navigate/segment/${report.segmentId}`}
                className="font-medium text-[#0D7377] hover:underline block mt-1"
              >
                {segment?.name ?? report.segmentId}
              </Link>
              {segment && (
                <div className="mt-1">
                  <SegmentStatusBadge status={segment.verificationStatus} />
                </div>
              )}
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                CORROBORATIONS
              </p>
              <p className="text-lg font-light mt-1">
                {report.corroborationCount} independent
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                EVIDENCE VISIBILITY
              </p>
              <p className="text-sm text-[#5A626A] mt-1">
                {isPublicPhoto
                  ? "Published to street gallery"
                  : report.imageKey
                  ? "Private moderator bucket"
                  : "No photograph attached"}
              </p>
            </div>
          </div>

          {report.duplicateOfReportId && (
            <div className="border border-[#B45309]/40 bg-[#B45309]/10 p-3 text-xs text-[#92400E]">
              Flagged as possible duplicate of{" "}
              <Link
                href={`/report/${report.duplicateOfReportId}`}
                className="underline font-medium"
              >
                {report.duplicateOfReportId}
              </Link>
              .
            </div>
          )}
        </div>

        <section className="bg-white border border-[#DDDAD1] p-8 space-y-4">
          <h2 className="text-2xl font-light tracking-tight">
            Verification History ({verifications.length})
          </h2>
          {verifications.length === 0 ? (
            <p className="text-sm text-[#5A626A]">
              Awaiting moderator review in{" "}
              <Link href="/city/reports" className="text-[#0D7377] underline">
                City Intelligence Moderation Queue
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-[#DDDAD1]">
              {verifications.map((v) => (
                <li key={v.verificationId} className="py-3 space-y-1 text-sm">
                  <p className="font-medium">
                    Decision: {v.decision} ·{" "}
                    <span className="text-[#5A626A] font-normal">
                      {v.timestamp.slice(0, 16).replace("T", " ")}
                    </span>
                  </p>
                  <p className="text-[#5A626A]">{v.notes}</p>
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
