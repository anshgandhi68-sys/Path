"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";

export default function SettingsPage() {
  const [highContrastText, setHighContrastText] = useState(true);
  const [preferTextOverMap, setPreferTextOverMap] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  async function handleResetBaseline() {
    const res = await fetch("/api/v1/demo/reset", { method: "POST" });
    if (res.ok) {
      setResetMsg("Baseline network data restored.");
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="border-b border-[#DDDAD1] pb-6 space-y-2">
          <p className="label-caps text-[#0D7377]">SETTINGS & ACCESSIBILITY</p>
          <h1 className="text-4xl font-light tracking-tight">
            Privacy & interface preferences.
          </h1>
        </div>

        <div className="bg-white border border-[#DDDAD1] p-8 space-y-6">
          <label className="flex items-start justify-between gap-4 pb-4 border-b border-[#DDDAD1] cursor-pointer">
            <div>
              <p className="font-medium text-sm">
                WCAG 2.2 AA Non-Colour Risk Indicators
              </p>
              <p className="text-xs text-[#5A626A] mt-0.5">
                Always pair status icons, dash patterns, and text labels with
                map states.
              </p>
            </div>
            <input
              type="checkbox"
              checked={highContrastText}
              onChange={(e) => setHighContrastText(e.target.checked)}
              className="accent-[#0D7377] mt-1"
            />
          </label>

          <label className="flex items-start justify-between gap-4 pb-4 border-b border-[#DDDAD1] cursor-pointer">
            <div>
              <p className="font-medium text-sm">
                Prefer Text Segment Table by Default
              </p>
              <p className="text-xs text-[#5A626A] mt-0.5">
                Helpful for screen-reader navigation or low-bandwidth mobile
                connections.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferTextOverMap}
              onChange={(e) => setPreferTextOverMap(e.target.checked)}
              className="accent-[#0D7377] mt-1"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium text-sm">Restore Pilot Baseline</p>
              <p className="text-xs text-[#5A626A] mt-0.5">
                Clears temporary test reports while preserving genuine field
                surveys.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetBaseline}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#DDDAD1] hover:border-[#0E1621] text-xs font-medium uppercase tracking-[0.1em]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Baseline</span>
            </button>
          </div>
          {resetMsg && (
            <p className="text-xs text-[#0D7377] font-medium">{resetMsg}</p>
          )}
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
