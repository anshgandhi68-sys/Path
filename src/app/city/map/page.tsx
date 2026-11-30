import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { CityNav } from "@/components/CityNav";
import { PilotMap } from "@/components/PilotMap";
import { requireAdminPage } from "@/lib/security/page-guard";
import { readDb } from "@/lib/storage/repository";

export const dynamic = "force-dynamic";

export default async function CityMapPage() {
  const session = await requireAdminPage("/city/map");
  const db = readDb();

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <CityNav displayName={session.displayName} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="space-y-1">
          <p className="label-caps text-[#0D7377]">MODULE A · ACCESSIBILITY MAP</p>
          <h1 className="text-3xl font-light tracking-tight">
            Pilot Pedestrian Graph & Barrier States
          </h1>
        </div>
        <PilotMap
          nodes={db.nodes}
          segments={db.segments}
          heightClass="h-[580px]"
        />
      </main>
      <RaahiFooter />
    </div>
  );
}
