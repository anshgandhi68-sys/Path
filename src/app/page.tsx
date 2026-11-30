"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  Pause,
  Play,
  Plus,
  Route,
  ShieldAlert,
} from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PathLogo } from "@/components/PathLogo";

const CAPABILITIES_BAR = [
  "MANUAL WHEELCHAIR",
  "POWERED WHEELCHAIR",
  "LIMITED MOBILITY",
  "CPWD 2021 BASELINE",
  "OSM + FIELD AUDIT",
];

const DEFAULT_EVIDENCE_TILES = [
  {
    label: "FIELD SURVEY",
    image: "/images/campus-ramp.jpg",
    alt: "Step-free campus courtyard pathway with handrail and tactile paving",
    href: "/survey",
    isCenter: false,
  },
  {
    label: "MEASURED WIDTH",
    image: "/images/tactile-kerb.jpg",
    alt: "Flush pedestrian kerb ramp and tactile guidance tiles",
    href: "/survey",
    isCenter: false,
  },
  {
    label: "ADD / PASTE PHOTO",
    image: "/images/hero-corridor.jpg",
    alt: "Shaded stone pedestrian corridor for camera barrier capture",
    href: "/report",
    isCenter: true,
  },
  {
    label: "BARRIER AUDIT",
    image: "/images/stair-barrier.jpg",
    alt: "Concrete pedestrian staircase blocking footpath continuity",
    href: "/evidence",
    isCenter: false,
  },
  {
    label: "LIVE GALLERY",
    image: "/images/campus-ramp.jpg",
    alt: "Verified accessible ramp segment in the PATH graph",
    href: "/evidence",
    isCenter: false,
  },
];

export default function HomePage() {
  const [motionPaused, setMotionPaused] = useState(false);
  const [segmentCount, setSegmentCount] = useState<number>(36);
  const [latestPublicPhotos, setLatestPublicPhotos] = useState<
    Array<{ url: string; label: string; href: string }>
  >([]);

  useEffect(() => {
    fetch("/api/v1/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.segmentCount) setSegmentCount(d.segmentCount);
      })
      .catch(() => {});

    fetch("/api/v1/reports")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const withImg = (d?.reports || [])
          .filter((r: { publicImageUrl?: string | null }) => Boolean(r.publicImageUrl))
          .slice(0, 2)
          .map(
            (r: {
              publicImageUrl: string;
              category: string;
              reportId: string;
            }) => ({
              url: r.publicImageUrl,
              label: r.category.replace(/_/g, " ").toUpperCase(),
              href: `/report/${r.reportId}`,
            })
          );
        setLatestPublicPhotos(withImg);
      })
      .catch(() => {});
  }, []);

  const tiles = DEFAULT_EVIDENCE_TILES.map((tile, idx) => {
    if (idx === 0 && latestPublicPhotos[0]) {
      return {
        ...tile,
        image: latestPublicPhotos[0].url,
        label: latestPublicPhotos[0].label,
        href: latestPublicPhotos[0].href,
      };
    }
    if (idx === 4 && latestPublicPhotos[1]) {
      return {
        ...tile,
        image: latestPublicPhotos[1].url,
        label: latestPublicPhotos[1].label,
        href: latestPublicPhotos[1].href,
      };
    }
    return tile;
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      {/* 1. HERO (min-height 820px on desktop) */}
      <section className="relative min-h-[720px] lg:min-h-[820px] flex flex-col justify-between overflow-hidden bg-[#0E1621] text-white">
        <div className="absolute inset-0 overflow-hidden">
          <img
            src="/images/hero-corridor.jpg"
            alt="Tree-lined accessible pedestrian promenade in India at dusk"
            className={`w-full h-full object-cover object-center transition-transform duration-[12000ms] ease-out ${
              motionPaused ? "scale-100" : "scale-105"
            }`}
          />
          <div className="absolute inset-0 bg-[#0E1621]/55 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0E1621]/85 via-[#0E1621]/25 to-[#0E1621]/55" />
        </div>

        <RaahiHeader transparent />

        <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-36 pb-12 mt-auto">
          <div className="grid lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-3 mb-6">
                <PathLogo size={22} variant="light" markOnly />
                <span className="w-8 h-px bg-[#E9AE58]" aria-hidden="true" />
                <span className="label-caps text-[#E6ECEB]">
                  THE JOURNEY CONTINUITY ENGINE
                </span>
              </div>

              <h1 className="leading-[0.88] select-none">
                <span className="block font-extralight text-6xl sm:text-7xl lg:text-[5.5rem] tracking-tight text-white/95">
                  Every
                </span>
                <span className="block font-semibold text-7xl sm:text-8xl lg:text-[8.5rem] tracking-tight -ml-1 -mt-2 sm:-mt-4 text-white">
                  Journey
                </span>
              </h1>
            </div>

            <div className="lg:col-span-5 lg:pb-3 space-y-6">
              <p className="text-[15px] sm:text-base font-normal text-white/85 leading-[1.65] max-w-md">
                A destination is not accessible when the footpath to reach it
                breaks. PATH models connected pedestrian geometry so one
                unavoidable barrier never gets averaged away.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/navigate?city=bengaluru&origin=blr-majestic&dest=blr-church-east"
                  className="group inline-flex items-center gap-3 rounded-full bg-[#F6F5F1] text-[#0E1621] px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.12em] hover:bg-[#E9AE58] hover:text-[#0E1621] transition-colors"
                >
                  <span>Start Navigation</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/navigate?city=mumbai&origin=node-main-gate&dest=node-infinite-east"
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-3.5 text-[12px] font-medium uppercase tracking-[0.12em] text-white hover:bg-white/10 transition-colors"
                >
                  <span>Mumbai Powai Demo</span>
                </Link>
                <Link
                  href="/report"
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-3.5 text-[12px] font-medium uppercase tracking-[0.12em] text-white hover:bg-white/10 transition-colors"
                >
                  <span>Add Street Photo</span>
                </Link>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <span className="label-caps text-white/60 mr-1">MODULES</span>
                <Link
                  href="/navigate"
                  title="PATH Navigate"
                  className="group block w-16 h-12 overflow-hidden border border-white/25 rounded-xs"
                >
                  <img
                    src="/images/campus-ramp.jpg"
                    alt="PATH Navigate preview"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </Link>
                <Link
                  href="/report"
                  title="PATH Vision"
                  className="group block w-16 h-12 overflow-hidden border border-white/25 rounded-xs"
                >
                  <img
                    src="/images/tactile-kerb.jpg"
                    alt="PATH Vision preview"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </Link>
                <Link
                  href="/city"
                  title="PATH City Intelligence"
                  className="group block w-16 h-12 overflow-hidden border border-white/25 rounded-xs"
                >
                  <img
                    src="/images/stair-barrier.jpg"
                    alt="PATH City Intelligence preview"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-[11px] uppercase tracking-[0.12em] font-medium text-white/70">
            <span>
              BENGALURU & MUMBAI CORRIDORS · ADAPTIVE PEDESTRIAN NAVIGATION FOR INDIA
            </span>
            <button
              type="button"
              onClick={() => setMotionPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
            >
              {motionPaused ? (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{motionPaused ? "RESUME MOTION" : "PAUSE MOTION"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. CAPABILITIES & PROFILES BAR */}
      <section
        aria-label="Supported mobility profiles and data standards"
        className="border-b border-[#DDDAD1] bg-[#F6F5F1]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-6">
          <span className="label-caps text-[#5A626A]">BUILT FOR</span>
          <div className="flex flex-wrap items-center gap-8 sm:gap-12">
            {CAPABILITIES_BAR.map((item, idx) => (
              <span
                key={item}
                className={`label-caps text-[#0E1621]/45 hover:text-[#0E1621] transition-colors cursor-default ${
                  idx >= 3 ? "hidden sm:inline" : ""
                }`}
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 3. 01 — THE CONTINUITY ENGINE */}
      <section className="py-20 lg:py-28 bg-[#F6F5F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5 relative">
            <div className="group relative h-[520px] sm:h-[600px] overflow-hidden bg-[#ECEAE3] border border-[#DDDAD1]">
              <img
                src="/images/campus-ramp.jpg"
                alt="Accessible step-free courtyard ramp with tactile paving"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <span className="absolute top-4 left-4 bg-[#F6F5F1]/90 backdrop-blur-xs px-3 py-1.5 label-caps text-[10px] text-[#0E1621]">
                BENGALURU & MUMBAI · LIVE NETWORK
              </span>
            </div>

            <div className="sm:absolute sm:-bottom-6 sm:-right-6 mt-4 sm:mt-0 bg-[#F6F5F1] border border-[#DDDAD1] p-6 shadow-md max-w-[260px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="label-caps text-[11px] text-[#5A626A]">
                  HARD BARRIER TOLERANCE
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full bg-[#E9AE58]"
                  aria-hidden="true"
                />
              </div>
              <p className="text-4xl font-extralight tracking-tight text-[#0E1621]">
                0%
              </p>
              <p className="text-[13px] text-[#5A626A] leading-snug">
                Stairs and blocked kerbs are never averaged away by short
                segments.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-10">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <span className="label-caps text-[#027E90]">01</span>
                <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
                <span className="label-caps text-[#5A626A]">
                  THE CONTINUITY ENGINE
                </span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-light tracking-tight leading-[1.08]">
                Audited end to end, so the journey holds.
              </h2>
              <div className="grid sm:grid-cols-2 gap-6 text-[15px] text-[#5A626A] leading-relaxed">
                <p>
                  A hospital entrance can have a compliant ramp while the
                  footpath leading to it ends in sixteen concrete stairs.
                  Traditional navigation measures distance; PATH models
                  connected physical continuity.
                </p>
                <p>
                  Every corridor tracks measured width, gradient, surface, kerb
                  transitions, and observation timestamps. Unknown segments are
                  explicitly disclosed and never promoted to verified access.
                </p>
              </div>
            </div>

            <div className="pt-8 border-t border-[#DDDAD1] grid sm:grid-cols-12 gap-8 items-end">
              <div className="sm:col-span-5 space-y-1">
                <p className="text-6xl sm:text-7xl font-extralight tracking-tight text-[#0E1621]">
                  {segmentCount}
                </p>
                <p className="label-caps text-[#5A626A]">
                  CONNECTED CORRIDORS MAPPED
                </p>
              </div>

              <div className="sm:col-span-7 space-y-5">
                <p className="label-caps text-[#5A626A]">
                  ROUTING CONSTRAINT ARCHITECTURE
                </p>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium uppercase tracking-[0.1em]">
                    <span>HARD FEASIBILITY ISOLATION</span>
                    <span className="text-[#5A626A]">100%</span>
                  </div>
                  <div className="h-1 bg-[#DDDAD1] overflow-hidden">
                    <div className="h-full bg-[#0D7377] w-full" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium uppercase tracking-[0.1em]">
                    <span>VERIFIED STEP-FREE COVERAGE</span>
                    <span className="text-[#5A626A]">67%</span>
                  </div>
                  <div className="h-1 bg-[#DDDAD1] overflow-hidden">
                    <div className="h-full bg-[#0D7377] w-2/3" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 02 — THREE CONNECTED PRODUCTS */}
      <section className="py-20 lg:py-28 border-t border-[#DDDAD1] bg-[#F6F5F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="label-caps text-[#0D7377]">02</span>
                <span className="w-6 h-px bg-[#DDDAD1]" aria-hidden="true" />
                <span className="label-caps text-[#5A626A]">
                  CONNECTED PRODUCTS
                </span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-light tracking-tight">
                Three workflows, one shared graph.
              </h2>
            </div>
            <p className="lg:col-span-5 text-[15px] text-[#5A626A] leading-relaxed">
              Every field photograph, moderation decision, and route calculation
              reads and updates the same underlying PATH Accessibility Graph.
            </p>
          </div>

          <Link href="/navigate" className="group block space-y-4">
            <div className="relative h-[360px] sm:h-[500px] overflow-hidden bg-[#ECEAE3] border border-[#DDDAD1]">
              <img
                src="/images/hero-corridor.jpg"
                alt="PATH Navigate adaptive pedestrian routing interface preview"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-[#0E1621]/25 group-hover:bg-[#0E1621]/40 transition-colors" />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-6 py-2.5 rounded-full bg-[#F6F5F1] text-[#0E1621] label-caps">
                  OPEN PATH NAVIGATE
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="label-caps text-[#5A626A] text-[11px]">
                  MODULE A · PROFILE-AWARE CONTINUITY ROUTING
                </p>
                <h3 className="text-2xl font-light tracking-tight mt-1">
                  PATH Navigate
                </h3>
              </div>
              <p className="text-[15px] text-[#5A626A] max-w-md">
                Compares verified step-free alternatives on real city streets,
                explains disqualified stair shortcuts, and discloses every
                unmapped meter.
              </p>
            </div>
          </Link>

          <div className="grid md:grid-cols-2 gap-8">
            <Link href="/report" className="group block space-y-4">
              <div className="relative h-[320px] sm:h-[400px] overflow-hidden bg-[#ECEAE3] border border-[#DDDAD1]">
                <img
                  src="/images/tactile-kerb.jpg"
                  alt="Street accessibility evidence photo of tactile paving and flush kerb ramp"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-[#0E1621]/20 group-hover:bg-[#0E1621]/40 transition-colors" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-6 py-2.5 rounded-full bg-[#F6F5F1] text-[#0E1621] label-caps">
                    OPEN PATH VISION
                  </span>
                </span>
              </div>
              <div>
                <p className="label-caps text-[#5A626A] text-[11px]">
                  MODULE B · PASTE, DROP & CAMERA EVIDENCE
                </p>
                <h3 className="text-2xl font-light tracking-tight mt-1">
                  PATH Vision
                </h3>
                <p className="text-[15px] text-[#5A626A] mt-1">
                  Paste photos directly from clipboard (`Cmd+V`), attach to live
                  segments, and run Amazon Bedrock visual triage with human
                  verification.
                </p>
              </div>
            </Link>

            <Link href="/city" className="group block space-y-4">
              <div className="relative h-[320px] sm:h-[400px] overflow-hidden bg-[#ECEAE3] border border-[#DDDAD1]">
                <img
                  src="/images/stair-barrier.jpg"
                  alt="Pedestrian staircase barrier documented for City Intelligence prioritization"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-[#0E1621]/20 group-hover:bg-[#0E1621]/40 transition-colors" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-6 py-2.5 rounded-full bg-[#F6F5F1] text-[#0E1621] label-caps">
                    OPEN CITY INTELLIGENCE
                  </span>
                </span>
              </div>
              <div>
                <p className="label-caps text-[#5A626A] text-[11px]">
                  MODULE C · BOTTLENECKS & MODERATION
                </p>
                <h3 className="text-2xl font-light tracking-tight mt-1">
                  PATH City Intelligence
                </h3>
                <p className="text-[15px] text-[#5A626A] mt-1">
                  Articulation-bridge bottleneck detection, explainable
                  intervention scoring, and evidence-gated resolution tracking.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 5. 03 — DARK SHOWCASE SECTION */}
      <section className="py-20 lg:py-28 bg-[#0E1621] text-[#F6F5F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="label-caps text-[#45B7BF]">03</span>
                <span className="w-6 h-px bg-white/20" aria-hidden="true" />
                <span className="label-caps text-[#9AA5B1]">FIELD REALITY</span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-light tracking-tight">
                What ordinary maps overlook.
              </h2>
            </div>
            <Link
              href="/how-it-works"
              className="label-caps text-[#45B7BF] hover:text-white transition-colors"
            >
              READ ARCHITECTURE & RULES →
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <Link
              href="/navigate"
              className="group relative h-[380px] overflow-hidden bg-[#0D7377]/90 border border-white/10 p-6 flex flex-col justify-between"
            >
              <img
                src="/images/stair-barrier.jpg"
                alt="Pedestrian staircase barrier blocking step-free travel"
                className="absolute inset-0 w-full h-full object-cover mix-blend-multiply opacity-80 group-hover:scale-105 transition-transform duration-700"
              />
              <span className="relative z-10 label-caps text-white/90">
                HARD CONSTRAINT RULE
              </span>
              <div className="relative z-10 space-y-2">
                <h3 className="text-2xl font-light leading-snug">
                  Why 603m with 16 stairs loses to 782m step-free.
                </h3>
                <p className="text-sm text-white/85">
                  Run the live Main Gate to LHC corridor routing in PATH
                  Navigate.
                </p>
              </div>
            </Link>

            <Link
              href="/survey"
              className="group relative h-[380px] overflow-hidden bg-[#162130] border border-white/10 p-6 flex flex-col justify-between"
            >
              <img
                src="/images/tactile-kerb.jpg"
                alt="Tactile paving and kerb ramp survey"
                className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-700"
              />
              <div className="relative z-10 flex items-center justify-between">
                <span className="label-caps text-white/80">FIELD AUDIT</span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-white text-[#0E1621] flex items-center justify-center">
                    <Route className="w-4 h-4" aria-hidden="true" />
                  </span>
                </span>
              </div>
              <div className="relative z-10 space-y-2">
                <h3 className="text-2xl font-light leading-snug">
                  Guided Mobile Field Survey
                </h3>
                <p className="text-sm text-white/80">
                  Capture exact measurements or mark UNKNOWN honestly without
                  guessing dimensions.
                </p>
              </div>
            </Link>

            <Link
              href="/city"
              className="group relative h-[380px] overflow-hidden bg-[#162130] border border-white/10 p-6 flex flex-col justify-between"
            >
              <img
                src="/images/campus-ramp.jpg"
                alt="Campus Hospital single-link bottleneck analysis"
                className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-700"
              />
              <div className="relative z-10 flex items-center justify-between">
                <span className="label-caps text-white/80">
                  GRAPH BOTTLENECKS
                </span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-[#0D7377] text-white flex items-center justify-center">
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="w-9 h-9 rounded-full bg-white text-[#0E1621] flex items-center justify-center">
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  </span>
                </span>
              </div>
              <div className="relative z-10 space-y-2">
                <h3 className="text-2xl font-light leading-snug">
                  Articulation-Bridge Intelligence
                </h3>
                <p className="text-sm text-white/80">
                  Identify single segments whose obstruction disconnects
                  essential hospitals or transit stops.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 6. 04 — PEOPLE & REAL-LIFE JOURNEYS */}
      <section className="py-20 lg:py-28 border-b border-[#DDDAD1] bg-[#ECEAE3]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="label-caps text-[#027E90]">04</span>
                <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
                <span className="label-caps text-[#5A626A]">
                  PEOPLE & JOURNEYS
                </span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-light tracking-tight">
                Designed around real mobility needs.
              </h2>
            </div>
            <div className="lg:col-span-5 flex flex-wrap lg:justify-end">
              <Link
                href="/stories"
                className="inline-flex items-center gap-2 rounded-full border border-[#0E1621] px-5 py-2.5 label-caps hover:bg-[#0E1621] hover:text-white transition-colors"
              >
                <span>Explore All Journeys</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                name: "Manual Wheelchair",
                desc: "Step-free ramps, <= 8.3% slope, >= 0.90 m width.",
                img: "/images/wheelchair-promenade.jpg",
                href: "/navigate?origin=node-main-gate&dest=node-infinite-east&profile=manual_wheelchair",
              },
              {
                name: "Powered Wheelchair",
                desc: "Wide turning clearance (>= 1.05 m) & flush kerbs.",
                img: "/images/powered-mobility.jpg",
                href: "/navigate?origin=node-main-gate&dest=node-hospital&profile=powered_wheelchair",
              },
              {
                name: "Limited Mobility",
                desc: "Low-effort level crossings & resting benches.",
                img: "/images/elderly-crossing.jpg",
                href: "/navigate?origin=node-convocation-plaza&dest=node-library&profile=limited_mobility",
              },
              {
                name: "Civic Contributors",
                desc: "Paste or snap street photos to protect routes.",
                img: "/images/civic-survey.jpg",
                href: "/report",
              },
            ].map((person) => (
              <Link
                key={person.name}
                href={person.href}
                className="group bg-white border border-[#DDDAD1] overflow-hidden flex flex-col"
              >
                <div className="h-56 overflow-hidden bg-[#ECEAE3]">
                  <img
                    src={person.img}
                    alt={person.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <h3 className="text-lg font-light tracking-tight">
                    {person.name}
                  </h3>
                  <p className="text-xs text-[#5A626A] leading-relaxed">
                    {person.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-4">
            {[
              {
                role: "DAILY WHEELCHAIR & MOBILITY RIDERS",
                who: "Manual, powered & limited-mobility travelers verifying end-to-end continuity before leaving home.",
              },
              {
                role: "CAREGIVERS, SENIORS & COMMUNITIES",
                who: "Seniors, families with strollers & campus volunteers crowdsourcing live street evidence.",
              },
              {
                role: "MUNICIPALITIES, METRO & JUDGES",
                who: "City engineers (Bengaluru BBMP / Mumbai BMC) & reviewers inspecting single-link network bottlenecks.",
              },
            ].map((aud) => (
              <div
                key={aud.role}
                className="bg-white border border-[#DDDAD1] p-5 space-y-1.5"
              >
                <p className="label-caps text-[10px] text-[#027E90]">
                  WHO USES PATH · {aud.role}
                </p>
                <p className="text-xs text-[#5A626A] leading-relaxed">
                  {aud.who}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. 05 — EVIDENCE PROTOCOL 5-COLUMN SQUARE GRID */}
      <section className="py-20 lg:py-28 bg-[#F6F5F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="label-caps text-[#0D7377]">05</span>
                <span className="w-6 h-px bg-[#DDDAD1]" aria-hidden="true" />
                <span className="label-caps text-[#5A626A]">
                  EVIDENCE PROTOCOL
                </span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-light tracking-tight">
                Inspect first. Verify. Never assume.
              </h2>
            </div>
            <p className="lg:col-span-5 text-[15px] text-[#5A626A] leading-relaxed">
              Every observation tracks timestamp, source confidence, duplicate
              checks, and moderator approval. Added street photos surface in
              real time across the gallery.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
            {tiles.map((tile) => (
              <Link
                key={tile.label}
                href={tile.href}
                className="group block space-y-3"
              >
                <div className="relative aspect-square overflow-hidden bg-[#ECEAE3] border border-[#DDDAD1]">
                  <img
                    src={tile.image}
                    alt={tile.alt}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  {tile.isCenter && (
                    <span className="absolute inset-0 flex items-center justify-center bg-[#0E1621]/25">
                      <span className="w-14 h-14 rounded-full bg-white/30 backdrop-blur-md border border-white/50 flex items-center justify-center text-white">
                        <Camera className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </span>
                  )}
                </div>
                <p className="label-caps text-[11px] text-[#5A626A] group-hover:text-[#0D7377] transition-colors">
                  {tile.label}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <RaahiFooter />
    </div>
  );
}
