"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import type { GraphSegment, StructuredMeasurement } from "@/lib/types/raahi";

function SurveyFormInner() {
  const searchParams = useSearchParams();
  const initialSegId = searchParams.get("segmentId") || "seg-lake-unmapped";

  const [segments, setSegments] = useState<GraphSegment[]>([]);
  const [segmentId, setSegmentId] = useState(initialSegId);
  const [coords, setCoords] = useState<[number, number]>([72.9149, 19.135]);
  const [consentGiven, setConsentGiven] = useState(false);
  const [notes, setNotes] = useState("");
  const [measurement, setMeasurement] = useState<StructuredMeasurement>({
    pathPresent: "yes",
    continuous: "unknown",
    stairsPresent: "unknown",
    rampPresent: "unknown",
    kerbTransitionSuitable: "unknown",
    surfaceCondition: "unknown",
    usableWidthMeters: null,
    inclinePct: null,
    obstructionPresent: "unknown",
    crossingAvailable: "unknown",
  });
  const [widthInput, setWidthInput] = useState("");
  const [inclineInput, setInclineInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/graph")
      .then((r) => r.json())
      .then((d) => setSegments(d.segments || []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!consentGiven) {
      setError("Consent is required before submitting field audit data.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        segmentId,
        coordinates: coords,
        direction: "both",
        notes: notes || undefined,
        consentGiven: true,
        measurement: {
          ...measurement,
          usableWidthMeters: widthInput.trim() ? Number(widthInput) : null,
          inclinePct: inclineInput.trim() ? Number(inclineInput) : null,
        },
        datasetScope: "field_observation",
      };
      const res = await fetch("/api/v1/surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Survey submission failed.");
      setDoneId(data.observation.observationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error submitting survey.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#DDDAD1] pb-6 space-y-2">
        <div className="flex items-center gap-3">
          <span className="label-caps text-[#0D7377]">FIELD AUDIT</span>
          <span className="w-6 h-px bg-[#DDDAD1]" aria-hidden="true" />
          <span className="label-caps text-[#5A626A]">
            STRUCTURED SEGMENT SURVEY
          </span>
        </div>
        <h1 className="text-4xl font-light tracking-tight">
          Guided pedestrian accessibility survey.
        </h1>
        <p className="text-[15px] text-[#5A626A]">
          Record verified physical attributes on mobile or desktop. Leave any
          unmeasured dimension as UNKNOWN — never guess measurements.
        </p>
      </div>

      {doneId ? (
        <div className="bg-white border border-[#0D7377] p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#0D7377]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            <h2 className="text-2xl font-light text-[#0E1621]">
              Field Audit Saved ({doneId})
            </h2>
          </div>
          <p className="text-sm text-[#5A626A]">
            Stored as a genuine <code>field_observation</code> record (kept
            separate from synthetic demo seeds).
          </p>
          <div className="flex gap-3">
            <Link
              href={`/navigate/segment/${segmentId}`}
              className="px-5 py-2.5 rounded-full bg-[#0E1621] text-white label-caps"
            >
              View Segment
            </Link>
            <button
              type="button"
              onClick={() => setDoneId(null)}
              className="px-5 py-2.5 rounded-full border border-[#DDDAD1] label-caps"
            >
              Audit Another Segment
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#DDDAD1] p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="border border-[#B91C1C]/40 bg-[#B91C1C]/10 p-3 text-xs text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <label className="flex items-start gap-3 p-4 border border-[#0D7377]/30 bg-[#0D7377]/5 cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              required
              className="mt-0.5 accent-[#0D7377]"
            />
            <span className="text-xs text-[#0E1621]">
              I confirm these observations reflect direct inspection (or
              explicit UNKNOWN markers) and consent to storing survey metadata.
            </span>
          </label>

          <div className="space-y-2">
            <label htmlFor="survey-seg" className="block label-caps">
              Pedestrian Segment
            </label>
            <select
              id="survey-seg"
              value={segmentId}
              onChange={(e) => {
                setSegmentId(e.target.value);
                const found = segments.find(
                  (s) => s.segmentId === e.target.value
                );
                if (found?.geometry.coordinates[0]) {
                  setCoords(found.geometry.coordinates[0]);
                }
              }}
              className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm"
            >
              {segments.map((s) => (
                <option key={s.segmentId} value={s.segmentId}>
                  {s.name} ({s.verificationStatus})
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {(
              [
                ["pathPresent", "Is a pedestrian path present?"],
                ["continuous", "Is the path continuous?"],
                ["stairsPresent", "Are stairs present?"],
                ["rampPresent", "Is a ramp present?"],
                ["kerbTransitionSuitable", "Is the kerb transition suitable?"],
                ["obstructionPresent", "Is an obstruction present?"],
                ["crossingAvailable", "Is a crossing available?"],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="space-y-1.5">
                <label htmlFor={field} className="block label-caps text-[11px]">
                  {label}
                </label>
                <select
                  id={field}
                  value={measurement[field]}
                  onChange={(e) =>
                    setMeasurement((prev) => ({
                      ...prev,
                      [field]: e.target.value as "yes" | "no" | "unknown",
                    }))
                  }
                  className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                  <option value="unknown">UNKNOWN (Uncertain)</option>
                </select>
              </div>
            ))}

            <div className="space-y-1.5">
              <label htmlFor="surface" className="block label-caps text-[11px]">
                Surface Condition
              </label>
              <select
                id="surface"
                value={measurement.surfaceCondition}
                onChange={(e) =>
                  setMeasurement((prev) => ({
                    ...prev,
                    surfaceCondition: e.target
                      .value as StructuredMeasurement["surfaceCondition"],
                  }))
                }
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              >
                {[
                  "unknown",
                  "concrete",
                  "paved",
                  "asphalt",
                  "paving_stones",
                  "unpaved",
                  "gravel",
                  "cobblestone",
                  "broken",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sw" className="block label-caps text-[11px]">
                Measured Usable Width (meters, blank = UNKNOWN)
              </label>
              <input
                id="sw"
                type="number"
                step="0.05"
                min="0.2"
                max="10"
                placeholder="UNKNOWN"
                value={widthInput}
                onChange={(e) => setWidthInput(e.target.value)}
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="si" className="block label-caps text-[11px]">
                Measured Incline (%, blank = UNKNOWN)
              </label>
              <input
                id="si"
                type="number"
                step="0.5"
                min="0"
                max="45"
                placeholder="UNKNOWN"
                value={inclineInput}
                onChange={(e) => setInclineInput(e.target.value)}
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="snotes" className="block label-caps text-[11px]">
              Field Notes
            </label>
            <textarea
              id="snotes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes on pinch points, drainage grates, or shade."
              className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full bg-[#0E1621] text-white px-6 py-3 label-caps hover:bg-[#0D7377] transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? "Saving Audit..." : "Submit Field Survey"}</span>
          </button>
        </form>
      )}
    </main>
  );
}

export default function SurveyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <Suspense
        fallback={
          <div className="flex-1 max-w-4xl mx-auto p-10 text-sm text-[#5A626A]">
            Loading survey...
          </div>
        }
      >
        <SurveyFormInner />
      </Suspense>
      <RaahiFooter />
    </div>
  );
}
