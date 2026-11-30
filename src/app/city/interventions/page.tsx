import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { CityNav } from "@/components/CityNav";
import { AdminInterventionsClient } from "@/components/AdminInterventionsClient";
import { requireAdminPage } from "@/lib/security/page-guard";

export const dynamic = "force-dynamic";

export default async function CityInterventionsPage() {
  const session = await requireAdminPage("/city/interventions");

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <CityNav displayName={session.displayName} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="border-b border-[#DDDAD1] pb-5 space-y-1">
          <p className="label-caps text-[#0D7377]">
            MODULES D & E · PRIORITISATION & RESOLUTION
          </p>
          <h1 className="text-3xl font-light tracking-tight">
            Explainable infrastructure priorities & maintenance tracking
          </h1>
          <p className="text-sm text-[#5A626A]">
            Priority scores are modelled heuristics (not official municipal
            classifications). Interventions require supporting improvement
            evidence before marking RESOLVED.
          </p>
        </div>
        <AdminInterventionsClient />
      </main>
      <RaahiFooter />
    </div>
  );
}
