import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="space-y-3 border-b border-[#DDDAD1] pb-6">
          <p className="label-caps text-[#0D7377]">PRIVACY & DATA PRACTICES</p>
          <h1 className="text-4xl font-light tracking-tight">
            Minimal data, private evidence, zero journey tracking.
          </h1>
        </div>

        <div className="space-y-6 text-[15px] text-[#5A626A] leading-relaxed">
          <section className="bg-white border border-[#DDDAD1] p-6 space-y-2">
            <h2 className="text-xl font-light text-[#0E1621]">
              1. No Permanent Journey History
            </h2>
            <p>
              PATH does not persist personal origin-to-destination trip
              histories. Route calculations use ephemeral snapshots cached in
              memory for 30 minutes and automatically purged.
            </p>
          </section>

          <section className="bg-white border border-[#DDDAD1] p-6 space-y-2">
            <h2 className="text-xl font-light text-[#0E1621]">
              2. Street Evidence & Private Uploads
            </h2>
            <p>
              Photographs uploaded via PATH Vision are validated via binary
              magic bytes and capped at 5 MB. Users explicitly choose whether
              street photos display in the public Evidence Gallery or remain
              restricted to authenticated moderators.
            </p>
          </section>

          <section className="bg-white border border-[#DDDAD1] p-6 space-y-2">
            <h2 className="text-xl font-light text-[#0E1621]">
              3. Explicit Consent & Pseudonymization
            </h2>
            <p>
              Browser GPS coordinates and camera uploads require explicit
              opt-in consent. Contributor identities are never revealed publicly;
              duplicate detection uses one-way HMAC fingerprints rather than
              storing raw IP addresses or personal identifiers.
            </p>
          </section>
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
