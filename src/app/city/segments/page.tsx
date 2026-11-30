import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { CityNav } from "@/components/CityNav";
import { SegmentStatusBadge } from "@/components/StatusBadge";
import { requireAdminPage } from "@/lib/security/page-guard";
import { readDb } from "@/lib/storage/repository";

export const dynamic = "force-dynamic";

export default async function CitySegmentsPage() {
  const session = await requireAdminPage("/city/segments");
  const db = readDb();

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <CityNav displayName={session.displayName} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="border-b border-[#DDDAD1] pb-5 space-y-1">
          <p className="label-caps text-[#0D7377]">SEGMENT MANAGEMENT</p>
          <h1 className="text-3xl font-light tracking-tight">
            All Pedestrian Graph Segments ({db.segments.length})
          </h1>
        </div>

        <div className="bg-white border border-[#DDDAD1] overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-[#ECEAE3] text-[11px] uppercase tracking-[0.1em]">
              <tr>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Name</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">State</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Length</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Width / Grade</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Confidence</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Action</th>
              </tr>
            </thead>
            <tbody>
              {db.segments.map((seg) => (
                <tr key={seg.segmentId} className="border-b border-[#DDDAD1]">
                  <td className="py-3 px-4 font-medium">{seg.name}</td>
                  <td className="py-3 px-4">
                    <SegmentStatusBadge status={seg.verificationStatus} />
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {seg.segmentLength} m
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {seg.measuredWidth !== null
                      ? `${seg.measuredWidth}m`
                      : "UNKNOWN"}{" "}
                    /{" "}
                    {seg.measuredIncline !== null
                      ? `${seg.measuredIncline}%`
                      : "UNKNOWN"}
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {Math.round(seg.evidenceConfidence * 100)}%
                  </td>
                  <td className="py-3 px-4">
                    <Link
                      href={`/city/segments/${seg.segmentId}`}
                      className="label-caps text-[#0D7377] hover:underline"
                    >
                      Inspect →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
