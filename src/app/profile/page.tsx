"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, SlidersHorizontal } from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { DEFAULT_PROFILES } from "@/lib/geospatial/profiles";
import type {
  MobilityConstraints,
  MobilityProfile,
  MobilityProfileType,
} from "@/lib/types/raahi";

export default function ProfilePage() {
  const [activeType, setActiveType] =
    useState<MobilityProfileType>("manual_wheelchair");
  const [profiles, setProfiles] = useState<
    Record<MobilityProfileType, MobilityProfile>
  >(DEFAULT_PROFILES);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/v1/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.profiles) setProfiles(d.profiles);
      })
      .catch(() => {});
  }, []);

  const current = profiles[activeType];

  function updateField<K extends keyof MobilityConstraints>(
    key: K,
    val: MobilityConstraints[K]
  ) {
    setSaved(false);
    setProfiles((prev) => ({
      ...prev,
      [activeType]: {
        ...prev[activeType],
        configurableConstraints: {
          ...prev[activeType].configurableConstraints,
          [key]: val,
        },
      },
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profileType: activeType,
        configurableConstraints: current.configurableConstraints,
      }),
    });
    if (res.ok) setSaved(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="border-b border-[#DDDAD1] pb-6 space-y-2">
          <div className="flex items-center gap-2 text-[#0D7377]">
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span className="label-caps">CONFIGURABLE MOBILITY PROFILES</span>
          </div>
          <h1 className="text-4xl font-light tracking-tight">
            Personalize your routing thresholds.
          </h1>
          <p className="text-sm text-[#5A626A]">
            Every user has different physical requirements. Adjust minimum
            clear width, maximum gradient, and unknown-segment tolerance.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {(Object.keys(DEFAULT_PROFILES) as MobilityProfileType[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveType(key);
                  setSaved(false);
                }}
                className={`px-4 py-2.5 border label-caps transition-colors ${
                  activeType === key
                    ? "bg-[#0E1621] text-white border-[#0E1621]"
                    : "bg-white text-[#5A626A] border-[#DDDAD1] hover:border-[#0E1621]"
                }`}
              >
                {profiles[key].label}
              </button>
            )
          )}
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white border border-[#DDDAD1] p-8 space-y-6"
        >
          <p className="text-sm text-[#5A626A]">{current.description}</p>
          <p className="text-xs text-[#0D7377] bg-[#0D7377]/5 border border-[#0D7377]/20 p-3">
            <strong>Threshold Standard Reference:</strong>{" "}
            {current.thresholdSource}
          </p>

          <div className="grid sm:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label htmlFor="min-w" className="block label-caps">
                Minimum Usable Width (m)
              </label>
              <input
                id="min-w"
                type="number"
                step="0.05"
                min="0.6"
                max="2.5"
                value={current.configurableConstraints.minWidthMeters}
                onChange={(e) =>
                  updateField("minWidthMeters", Number(e.target.value))
                }
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="max-inc" className="block label-caps">
                Maximum Ramp Incline (%)
              </label>
              <input
                id="max-inc"
                type="number"
                step="0.5"
                min="2"
                max="20"
                value={current.configurableConstraints.maxInclinePct}
                onChange={(e) =>
                  updateField("maxInclinePct", Number(e.target.value))
                }
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="max-dist" className="block label-caps">
                Preferred Max Distance (m)
              </label>
              <input
                id="max-dist"
                type="number"
                step="100"
                min="200"
                max="10000"
                value={
                  current.configurableConstraints.maxAcceptableWalkingMeters
                }
                onChange={(e) =>
                  updateField(
                    "maxAcceptableWalkingMeters",
                    Number(e.target.value)
                  )
                }
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="speed" className="block label-caps">
                Travel Pace (m/s)
              </label>
              <input
                id="speed"
                type="number"
                step="0.05"
                min="0.3"
                max="2.5"
                value={current.configurableConstraints.travelSpeedMps}
                onChange={(e) =>
                  updateField("travelSpeedMps", Number(e.target.value))
                }
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#DDDAD1] text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!current.configurableConstraints.allowStairs}
                onChange={(e) => updateField("allowStairs", !e.target.checked)}
                className="accent-[#0D7377]"
              />
              <span>Strictly exclude stairs</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={current.configurableConstraints.requireKerbRamp}
                onChange={(e) =>
                  updateField("requireKerbRamp", e.target.checked)
                }
                className="accent-[#0D7377]"
              />
              <span>Require kerb ramp at crossings</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={current.configurableConstraints.allowUnknownSegments}
                onChange={(e) =>
                  updateField("allowUnknownSegments", e.target.checked)
                }
                className="accent-[#0D7377]"
              />
              <span>Show unverified fallback routes (disclosed)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={current.configurableConstraints.avoidRoughSurfaces}
                onChange={(e) =>
                  updateField("avoidRoughSurfaces", e.target.checked)
                }
                className="accent-[#0D7377]"
              />
              <span>Penalize rough / unpaved surfaces</span>
            </label>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              className="rounded-full bg-[#0E1621] text-white px-6 py-3 label-caps hover:bg-[#0D7377] transition-colors"
            >
              Save Profile Thresholds
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#0D7377] font-medium">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Saved to pilot profile</span>
              </span>
            )}
          </div>
        </form>
      </main>
      <RaahiFooter />
    </div>
  );
}
