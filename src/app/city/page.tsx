import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { CityNav } from "@/components/CityNav";
import { requireAdminPage } from "@/lib/security/page-guard";
import { readDb } from "@/lib/storage/repository";
import { analyzeNetworkBottlenecks } from "@/lib/intelligence/city-intelligence";

export const dynamic = "force-dynamic";

export default async function CityOverviewPage() {
  const session = await requireAdminPage("/city");
  const db = readDb();
  const network = analyzeNetworkBottlenecks(
    db.nodes,
    db.segments,
    "manual_wheelchair"
  );
  const pendingReports = db.reports.filter(
    (r) =>
      r.status === "SUBMITTED" ||
      r.status === "UNDER_REVIEW" ||
      r.status === "COMMUNITY_CORROBORATED"
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <CityNav displayName={session.displayName} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <div className="border-b border-[#DDDAD1] pb-6 space-y-2">
          <p className="label-caps text-[#0D7377]">
            MODULE C · INFRASTRUCTURE & NETWORK INTELLIGENCE
          </p>
          <h1 className="text-4xl font-light tracking-tight">
            Pedestrian network health & bottleneck overview.
          </h1>
          <p className="text-xs text-[#5A626A]">{network.modelledDisclaimer}</p>
        </div>

        {/* KPI Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white border border-[#DDDAD1] p-6 space-y-1">
            <p className="label-caps text-[10px] text-[#5A626A]">
              VERIFIED COVERAGE
            </p>
            <p className="text-5xl font-extralight">
              {network.verifiedCoveragePct}%
            </p>
            <p className="text-xs text-[#5A626A]">
              Of {network.totalLengthMeters}m pilot network
            </p>
          </div>

          <div className="bg-white border border-[#DDDAD1] p-6 space-y-1">
            <p className="label-caps text-[10px] text-[#5A626A]">
              PENDING MODERATION
            </p>
            <p className="text-5xl font-extralight text-[#1D4ED8]">
              {pendingReports.length}
            </p>
            <Link
              href="/city/reports"
              className="text-xs text-[#0D7377] hover:underline block pt-1"
            >
              Review reports queue →
            </Link>
          </div>

          <div className="bg-white border border-[#DDDAD1] p-6 space-y-1">
            <p className="label-caps text-[10px] text-[#5A626A]">
              MODELLED BRIDGES
            </p>
            <p className="text-5xl font-extralight text-[#B45309]">
              {network.criticalBridges.length}
            </p>
            <p className="text-xs text-[#5A626A]">
              Single-point-of-failure corridors
            </p>
          </div>

          <div className="bg-white border border-[#DDDAD1] p-6 space-y-1">
            <p className="label-caps text-[10px] text-[#5A626A]">
              VERIFIED BARRIERS
            </p>
            <p className="text-5xl font-extralight text-[#B91C1C]">
              {network.stateBreakdown.VERIFIED_BARRIER +
                network.stateBreakdown.TEMPORARILY_BLOCKED}
            </p>
            <Link
              href="/city/interventions"
              className="text-xs text-[#0D7377] hover:underline block pt-1"
            >
              Prioritise interventions →
            </Link>
          </div>
        </div>

        {/* Network State Distribution */}
        <section className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white border border-[#DDDAD1] p-6 space-y-4">
            <h2 className="text-2xl font-light tracking-tight">
              Segment Data State Breakdown
            </h2>
            <div className="space-y-3">
              {Object.entries(network.stateBreakdown).map(([state, count]) => {
                const pct =
                  network.totalSegments > 0
                    ? Math.round((count / network.totalSegments) * 100)
                    : 0;
                return (
                  <div key={state} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium uppercase tracking-[0.08em]">
                      <span>{state.replace(/_/g, " ")}</span>
                      <span className="text-[#5A626A]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1 bg-[#ECEAE3]">
                      <div
                        className="h-full bg-[#0D7377]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-[#DDDAD1] p-6 space-y-4">
            <h2 className="text-2xl font-light tracking-tight">
              Essential Destination Connectivity (Manual Wheelchair)
            </h2>
            <ul className="divide-y divide-[#DDDAD1] text-sm">
              {network.essentialDestinations.map((dest) => (
                <li
                  key={dest.nodeId}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-medium">{dest.label}</p>
                    <p className="text-xs text-[#5A626A] uppercase">
                      {dest.category}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium uppercase tracking-[0.08em] border ${
                      dest.accessibleFromMainGate
                        ? "bg-[#0D7377]/10 text-[#0A5A5E] border-[#0D7377]/30"
                        : "bg-[#B91C1C]/10 text-[#991B1B] border-[#B91C1C]/30"
                    }`}
                  >
                    {dest.accessibleFromMainGate
                      ? "Connected from Main Gate"
                      : "Disconnected"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Tarjan Bottleneck Bridges */}
        <section className="bg-white border border-[#DDDAD1] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-light tracking-tight">
              Modelled Network Bottlenecks (Tarjan Bridge Analysis)
            </h2>
            <span className="label-caps text-[10px] text-[#B45309]">
              MODELLED GRAPH FINDING · NOT MEASURED SOCIAL IMPACT
            </span>
          </div>
          <div className="divide-y divide-[#DDDAD1]">
            {network.criticalBridges.map((bridge) => (
              <div
                key={bridge.segmentId}
                className="py-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-medium">{bridge.segmentName}</p>
                  <p className="text-xs text-[#5A626A]">
                    {bridge.fromLabel} ↔ {bridge.toLabel}
                    {bridge.connectsEssentialDestination
                      ? ` · Sole accessible link for: ${bridge.affectedDestinations.join(", ")}`
                      : ""}
                  </p>
                </div>
                <Link
                  href={`/city/segments/${bridge.segmentId}`}
                  className="label-caps text-[#0D7377] hover:underline"
                >
                  Inspect Segment →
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
