import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { CityNav } from "@/components/CityNav";
import { requireAdminPage } from "@/lib/security/page-guard";
import { readDb } from "@/lib/storage/repository";

export const dynamic = "force-dynamic";

export default async function CityAuditPage() {
  const session = await requireAdminPage("/city/audit");
  const db = readDb();
  const logs = [...db.auditLogs].reverse();

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <CityNav displayName={session.displayName} />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="border-b border-[#DDDAD1] pb-5 space-y-1">
          <p className="label-caps text-[#0D7377]">ADMINISTRATIVE AUDIT TRAIL</p>
          <h1 className="text-3xl font-light tracking-tight">
            Immutable action & verification log ({logs.length})
          </h1>
        </div>

        <div className="bg-white border border-[#DDDAD1] divide-y divide-[#DDDAD1]">
          {logs.map((entry) => (
            <div
              key={entry.auditId}
              className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm"
            >
              <div className="space-y-0.5">
                <p className="font-medium">
                  {entry.action}{" "}
                  <span className="text-[#5A626A] font-normal">
                    ({entry.resourceType}: {entry.resourceId})
                  </span>
                </p>
                <p className="text-xs text-[#5A626A]">{entry.details}</p>
              </div>
              <div className="text-right text-xs text-[#5A626A]">
                <p>{entry.actorId}</p>
                <p>{entry.timestamp.slice(0, 19).replace("T", " ")}</p>
              </div>
            </div>
          ))}
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
