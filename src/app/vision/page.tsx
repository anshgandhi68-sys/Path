"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Cpu, Eye, ShieldCheck } from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PathLogo } from "@/components/PathLogo";
import { PhotoDropPasteZone } from "@/components/PhotoDropPasteZone";
import type { VisionAnalysisSuggestion } from "@/lib/types/raahi";

const SAMPLE_SCENES = [
  {
    title: "Unexpected Footpath Staircase",
    image: "/images/stair-barrier.jpg",
    segmentId: "seg-main-stairs",
    note: "Full-width concrete steps interrupting footpath without bypass ramp.",
  },
  {
    title: "Flush Tactile Kerb Crossing",
    image: "/images/tactile-kerb.jpg",
    segmentId: "seg-ypoint-connector",
    note: "Level zebra crossing with blister tactile paving and dropped kerb.",
  },
  {
    title: "Step-Free Campus Ramp",
    image: "/images/campus-ramp.jpg",
    segmentId: "seg-ypoint-ramp",
    note: "Wide 1:17 continuous concrete ramp with brushed handrail.",
  },
];

export default function VisionStudioPage() {
  const [analysis, setAnalysis] = useState<VisionAnalysisSuggestion | null>(null);
  const [uploadedKey, setUploadedKey] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="grid lg:grid-cols-12 gap-8 items-end border-b border-[#DDDAD1] pb-8">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center gap-3">
              <PathLogo size={20} variant="dark" markOnly />
              <span className="label-caps text-[#027E90]">
                PATH VISION STUDIO
              </span>
              <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
              Turn street photos into structured accessibility evidence.
            </h1>
            <p className="text-[15px] text-[#5A626A] max-w-2xl leading-relaxed">
              Paste a street photo from your clipboard (`Cmd+V` / `Ctrl+V`),
              drop an image, or upload from camera. PATH Vision validates image
              magic bytes, runs visual triage (Amazon Bedrock with honest manual
              fallback), and requires human verification before updating routes.
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right flex flex-wrap lg:justify-end gap-3">
            <Link
              href="/report"
              className="inline-flex items-center gap-2 rounded-full bg-[#0E1621] text-white px-5 py-2.5 label-caps hover:bg-[#027E90]"
            >
              <span>Full Barrier Form</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/evidence"
              className="inline-flex items-center gap-2 rounded-full border border-[#DDDAD1] bg-white px-5 py-2.5 label-caps hover:border-[#0E1621]"
            >
              <span>Evidence Gallery</span>
            </Link>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 bg-white border border-[#DDDAD1] p-6 sm:p-8 space-y-6">
            <PhotoDropPasteZone
              consentGiven={true}
              onUploaded={(res) => {
                setUploadedKey(res.imageKey);
                setUploadedUrl(res.publicUrl);
                setAnalysis(res.aiAnalysis);
              }}
            />

            {uploadedKey && (
              <div className="border-t border-[#DDDAD1] pt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-[#027E90] font-medium">
                  Image ID: {uploadedKey}
                </span>
                <div className="flex gap-3">
                  {uploadedUrl && (
                    <Link
                      href="/evidence"
                      className="underline text-[#0E1621]"
                    >
                      View in Gallery
                    </Link>
                  )}
                  <Link
                    href="/report"
                    className="font-medium text-[#027E90] underline"
                  >
                    Attach to Barrier Report →
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="bg-[#0E1621] text-[#F6F5F1] p-7 space-y-4">
              <div className="flex items-center justify-between">
                <span className="label-caps text-[#E9AE58] inline-flex items-center gap-2">
                  <Cpu className="w-4 h-4" aria-hidden="true" />
                  <span>VISION TRIAGE INSPECTOR</span>
                </span>
                <span className="text-[11px] uppercase tracking-[0.1em] text-[#9AA5B1]">
                  {analysis ? analysis.status : "AWAITING PHOTO"}
                </span>
              </div>

              {analysis ? (
                <div className="space-y-3 text-xs">
                  <p className="text-sm text-white leading-relaxed">
                    {analysis.visibleObstacleDescription}
                  </p>
                  <p className="text-[#9AA5B1]">
                    Provider: {analysis.modelName} · Confidence:{" "}
                    {analysis.detectionConfidence !== null
                      ? `${Math.round(analysis.detectionConfidence * 100)}%`
                      : "N/A (Honest Manual Fallback)"}
                  </p>
                  <div className="pt-3 border-t border-white/10 space-y-1.5">
                    <p className="label-caps text-[10px] text-[#45B7BF]">
                      QUESTIONS REQUIRING HUMAN VERIFICATION
                    </p>
                    <ul className="list-disc list-inside space-y-1 text-[#D1D7DD]">
                      {analysis.questionsForHumanVerification.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[11px] text-[#9AA5B1] italic pt-1">
                    {analysis.limitationsNote}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-[#C8D0D8] leading-relaxed">
                  Paste or drop any street photograph on the left to inspect
                  PATH Vision&apos;s magic-byte verification, storage isolation,
                  and human-verification checklist.
                </p>
              )}
            </div>

            <div className="bg-white border border-[#DDDAD1] p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#027E90]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span className="label-caps">STRICT AI SAFETY BOUNDARIES</span>
              </div>
              <ul className="text-xs text-[#5A626A] space-y-1.5 list-disc list-inside">
                <li>
                  Never infers exact ramp gradient (%) or exact path width in
                  meters from an uncalibrated photo.
                </li>
                <li>
                  Never certifies an entire street as accessible from a single
                  photograph.
                </li>
                <li>
                  AI suggestions never automatically overwrite verified graph
                  records without moderator review.
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Sample Street Reference Cases */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#027E90]" aria-hidden="true" />
            <h2 className="text-2xl font-light tracking-tight">
              Sample Pedestrian Infrastructure Observations
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {SAMPLE_SCENES.map((scene) => (
              <Link
                key={scene.title}
                href={`/navigate/segment/${scene.segmentId}`}
                className="group bg-white border border-[#DDDAD1] overflow-hidden"
              >
                <div className="h-52 overflow-hidden bg-[#ECEAE3]">
                  <img
                    src={scene.image}
                    alt={scene.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="p-5 space-y-1">
                  <h3 className="text-lg font-light">{scene.title}</h3>
                  <p className="text-xs text-[#5A626A]">{scene.note}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <RaahiFooter />
    </div>
  );
}
