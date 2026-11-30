import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Cpu,
  Layers,
  Mic,
  ShieldCheck,
} from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PathLogo } from "@/components/PathLogo";
import { readDb } from "@/lib/storage/repository";

export const dynamic = "force-dynamic";

export default function FeaturesPage() {
  const db = readDb();
  const verifiedCount = db.segments.filter(
    (s) => s.verificationStatus === "VERIFIED_ACCESSIBLE"
  ).length;
  const barrierCount = db.segments.filter(
    (s) =>
      s.verificationStatus === "VERIFIED_BARRIER" ||
      s.verificationStatus === "TEMPORARILY_BLOCKED"
  ).length;

  const PILLARS = [
    {
      icon: Compass,
      title: "Hard-Constraint Continuity Routing",
      desc: "Two-pass constrained Yen's K-shortest paths separate hard feasibility (stairs, width pinch points, steep ramps, missing kerbs) from soft distance costs. One barrier never gets averaged away.",
      href: "/navigate",
      cta: "Open PATH Navigate",
    },
    {
      icon: Cpu,
      title: "PATH Vision & Instant Photo Paste",
      desc: "Paste screenshots/photos (`Cmd+V` / `Ctrl+V`), drag-and-drop, or capture on mobile. Binary magic-byte validation, duplicate detection, and Bedrock AI triage with honest manual fallback.",
      href: "/vision",
      cta: "Open Vision Studio",
    },
    {
      icon: Layers,
      title: "City Intelligence & Bottlenecks",
      desc: "Tarjan's Articulation-Point & Bridge analysis highlights single corridors disconnecting hospitals or transit stops, paired with explainable 7-factor maintenance prioritisation.",
      href: "/city",
      cta: "Open City Intelligence",
    },
    {
      icon: Mic,
      title: "Voice & Text Website Copilot",
      desc: "Built-in speech-recognition and text AI assistant at the bottom-right corner lets users route between landmarks, open any page, query live barriers, or scroll hands-free.",
      href: "/stories",
      cta: "Explore User Journeys",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        <div className="grid lg:grid-cols-12 gap-8 items-end border-b border-[#DDDAD1] pb-8">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center gap-3">
              <PathLogo size={20} variant="dark" markOnly />
              <span className="label-caps text-[#027E90]">
                WHAT PATH DOES · PLATFORM CAPABILITIES
              </span>
              <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
              Every tool required to map, verify, and navigate accessible cities.
            </h1>
          </div>
          <div className="lg:col-span-4 grid grid-cols-2 gap-4 bg-white border border-[#DDDAD1] p-4">
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                VERIFIED STEP-FREE
              </p>
              <p className="text-3xl font-extralight text-[#027E90]">
                {verifiedCount}
              </p>
            </div>
            <div>
              <p className="label-caps text-[10px] text-[#5A626A]">
                LOGGED BARRIERS
              </p>
              <p className="text-3xl font-extralight text-[#B91C1C]">
                {barrierCount}
              </p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="bg-white border border-[#DDDAD1] p-8 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 bg-[#0E1621] text-[#E9AE58] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h2 className="text-2xl font-light tracking-tight">
                    {p.title}
                  </h2>
                  <p className="text-sm text-[#5A626A] leading-relaxed">
                    {p.desc}
                  </p>
                </div>
                <Link
                  href={p.href}
                  className="inline-flex items-center gap-2 label-caps text-[#027E90] hover:underline"
                >
                  <span>{p.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            );
          })}
        </div>

        <div className="bg-[#0E1621] text-[#F6F5F1] p-8 sm:p-10 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-[#E9AE58]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span className="label-caps">TRADITIONAL MAPS VS. PATH</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-light">
              Distance-first maps treat every sidewalk equally. PATH treats
              accessibility as an unbroken chain.
            </h2>
          </div>
          <Link
            href="/navigate"
            className="rounded-full bg-[#F6F5F1] text-[#0E1621] px-6 py-3 label-caps hover:bg-[#E9AE58] transition-colors"
          >
            Launch Interactive Map
          </Link>
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
