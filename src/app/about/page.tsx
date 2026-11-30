import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="space-y-3 border-b border-[#DDDAD1] pb-8">
          <p className="label-caps text-[#0D7377]">ABOUT PATH</p>
          <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
            Do not just map the destination. Understand the entire journey.
          </h1>
        </div>

        <div className="grid sm:grid-cols-2 gap-8 text-[15px] text-[#5A626A] leading-relaxed">
          <p>
            PATH — The Journey Continuity Engine — is built for the Techfest
            IIT Bombay 2026–27 Campus to Cloud Hackathon (sponsored by AWS). It
            addresses a core gap in Indian pedestrian mobility: a building
            entrance may be wheelchair accessible while the footpath approach is
            broken, blocked, or interrupted by unexpected stairs.
          </p>
          <p>
            Unlike traditional distance-first maps, PATH models pedestrian
            networks as a connected accessibility graph with strict separation
            between hard feasibility barriers and soft comfort costs. We do not
            claim official municipal partnerships or universal safety
            guarantees; every route transparently discloses evidence freshness
            and unverified sections.
          </p>
        </div>

        <div className="bg-white border border-[#DDDAD1] p-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-light">Try the Bengaluru & Mumbai Networks</h2>
            <p className="text-sm text-[#5A626A] mt-1">
              Explore citywide street routing across Bengaluru & Mumbai, Powai
              campus corridors, and live street photo evidence.
            </p>
          </div>
          <Link
            href="/navigate"
            className="px-6 py-3 rounded-full bg-[#0E1621] text-white label-caps hover:bg-[#0D7377]"
          >
            Open PATH Navigate
          </Link>
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
