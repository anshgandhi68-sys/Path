"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Cpu, MapPin } from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PhotoDropPasteZone } from "@/components/PhotoDropPasteZone";
import { PathLogo } from "@/components/PathLogo";
import type { CopilotAction } from "@/app/api/v1/assistant/route";
import {
  BARRIER_CATEGORIES,
  type BarrierCategory,
  type GraphSegment,
  type VisionAnalysisSuggestion,
} from "@/lib/types/raahi";

function ReportFormInner() {
  const searchParams = useSearchParams();
  const initialSegId = searchParams.get("segmentId") || "seg-infinite-mid-east";
  const initialSegName = searchParams.get("segName");
  const initialCity = searchParams.get("city") as "mumbai" | "bengaluru" | null;
  const qpLng = Number(searchParams.get("lng"));
  const qpLat = Number(searchParams.get("lat"));
  const hasCustomCoords =
    Number.isFinite(qpLng) && Number.isFinite(qpLat) && (qpLng !== 0 || qpLat !== 0);

  const [segments, setSegments] = useState<GraphSegment[]>([]);
  const [segmentId, setSegmentId] = useState(initialSegId);
  const [category, setCategory] = useState<BarrierCategory>("blocked_footpath");
  const [description, setDescription] = useState("");
  const [coords, setCoords] = useState<[number, number]>(
    hasCustomCoords ? [qpLng, qpLat] : [72.917, 19.1335]
  );
  const [isTemporary, setIsTemporary] = useState(false);
  const [validityHours, setValidityHours] = useState(48);
  const [consentGiven, setConsentGiven] = useState(true);
  const [usableWidth, setUsableWidth] = useState<string>("");
  const [inclinePct, setInclinePct] = useState<string>("");

  const [uploadedImageKey, setUploadedImageKey] = useState<string | null>(null);
  const [uploadedPublicUrl, setUploadedPublicUrl] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<VisionAnalysisSuggestion | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    reportId: string;
    duplicateDetected: boolean;
    duplicateOfReportId: string | null;
    selfCorroborationBlocked: boolean;
  } | null>(null);

  useEffect(() => {
    fetch("/api/v1/graph")
      .then((r) => r.json())
      .then((d) => {
        setSegments(d.segments || []);
        const found = (d.segments || []).find(
          (s: GraphSegment) => s.segmentId === initialSegId
        );
        if (found?.geometry.coordinates[0]) {
          setCoords(found.geometry.coordinates[0]);
        }
      })
      .catch(() => {});
  }, [initialSegId]);

  useEffect(() => {
    const applyFill = (act: CopilotAction) => {
      if (act.type !== "FILL_REPORT") return;
      if (act.category) setCategory(act.category);
      if (act.description) setDescription(act.description);
      if (act.isTemporary !== undefined) setIsTemporary(act.isTemporary);
    };
    try {
      const pending = sessionStorage.getItem("path:pending-action");
      if (pending) {
        const parsed = JSON.parse(pending) as CopilotAction;
        if (parsed.type === "FILL_REPORT") {
          sessionStorage.removeItem("path:pending-action");
          setTimeout(() => applyFill(parsed), 0);
        }
      }
    } catch {
      // Ignore storage errors
    }
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<CopilotAction>).detail;
      if (detail) applyFill(detail);
    };
    window.addEventListener("path:copilot-action", handler);
    return () => window.removeEventListener("path:copilot-action", handler);
  }, []);

  function handleSegmentChange(id: string) {
    setSegmentId(id);
    const seg = segments.find((s) => s.segmentId === id);
    if (seg?.geometry.coordinates[0]) {
      setCoords(seg.geometry.coordinates[0]);
    }
  }

  function handleGetGps() {
    if (!consentGiven) {
      setError("Please confirm data & location consent first.");
      return;
    }
    if (!navigator.geolocation) {
      setError("Browser geolocation is unavailable; select segment manually.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([
          Math.round(pos.coords.longitude * 100000) / 100000,
          Math.round(pos.coords.latitude * 100000) / 100000,
        ]);
        setError(null);
      },
      () => {
        setError(
          "Could not obtain GPS fix. Coordinates remain anchored to the selected street segment."
        );
      }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!consentGiven) {
      setError("Explicit consent is required before submitting evidence.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const widthNum = usableWidth.trim() ? Number(usableWidth) : null;
      const inclineNum = inclinePct.trim() ? Number(inclinePct) : null;

      const res = await fetch("/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segmentId,
          customSegmentName:
            segmentId.startsWith("city-seg-") && initialSegName
              ? initialSegName
              : undefined,
          city:
            segmentId.startsWith("city-seg-") &&
            (initialCity === "bengaluru" || initialCity === "mumbai")
              ? initialCity
              : undefined,
          category,
          description,
          location: coords,
          imageKey: uploadedImageKey,
          isTemporary,
          validityHours: isTemporary ? validityHours : undefined,
          consentGiven: true,
          structuredMeasurement:
            widthNum !== null || inclineNum !== null
              ? {
                  pathPresent: "yes",
                  continuous: "no",
                  stairsPresent: category === "stairs" ? "yes" : "unknown",
                  rampPresent: "unknown",
                  kerbTransitionSuitable:
                    category === "missing_kerb_ramp" ? "no" : "unknown",
                  surfaceCondition:
                    category === "broken_pavement" ? "broken" : "unknown",
                  usableWidthMeters: Number.isFinite(widthNum) ? widthNum : null,
                  inclinePct: Number.isFinite(inclineNum) ? inclineNum : null,
                  obstructionPresent: "yes",
                  crossingAvailable: "unknown",
                }
              : null,
          aiAnalysis,
          datasetScope: "field_observation",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit report.");
      }
      if (data.segmentId) {
        setSegmentId(data.segmentId);
      }
      setSubmittedResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const currentSegName =
    segments.find((s) => s.segmentId === segmentId)?.name ??
    initialSegName ??
    undefined;

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#DDDAD1] pb-6 space-y-2">
        <div className="flex items-center gap-3">
          <PathLogo size={20} variant="dark" markOnly />
          <span className="label-caps text-[#027E90]">PATH VISION</span>
          <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
          <span className="label-caps text-[#5A626A]">
            LIVE STREET EVIDENCE & PHOTO REPORTING
          </span>
        </div>
        <h1 className="text-4xl font-light tracking-tight">
          Report a street accessibility barrier.
        </h1>
        <p className="text-[15px] text-[#5A626A] max-w-2xl">
          Paste a photograph from your clipboard (`Cmd+V` / `Ctrl+V`), drag &
          drop, or capture from camera. Choose whether your street photo displays
          on the Evidence Gallery & segment pages or remains moderator-only.
        </p>
      </div>

      {submittedResult ? (
        <div className="bg-white border border-[#0D7377] p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-[#0D7377]">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            <h2 className="text-2xl font-light text-[#0E1621]">
              Evidence Published & Queued for Verification
            </h2>
          </div>
          <p className="text-sm text-[#5A626A]">
            Tracking Reference:{" "}
            <strong className="text-[#0E1621]">
              {submittedResult.reportId}
            </strong>
          </p>
          {uploadedPublicUrl && (
            <div className="max-w-sm border border-[#DDDAD1] overflow-hidden">
              <img
                src={uploadedPublicUrl}
                alt="Submitted street evidence"
                className="w-full h-48 object-cover"
              />
            </div>
          )}
          {submittedResult.duplicateDetected && (
            <div className="border border-[#B45309]/40 bg-[#B45309]/10 p-4 text-xs text-[#92400E]">
              Possible duplicate detected against{" "}
              <strong>{submittedResult.duplicateOfReportId}</strong>.
              {submittedResult.selfCorroborationBlocked
                ? " Same contributor fingerprint prevented from inflating corroboration count."
                : " Independent corroboration counter updated."}
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={`/report/${submittedResult.reportId}`}
              className="px-5 py-2.5 rounded-full bg-[#0E1621] text-white label-caps hover:bg-[#0D7377]"
            >
              View Live Report Page
            </Link>
            <Link
              href="/evidence"
              className="px-5 py-2.5 rounded-full bg-[#0D7377] text-white label-caps hover:bg-[#09595C]"
            >
              Open Evidence Gallery
            </Link>
            <Link
              href={`/navigate/segment/${segmentId}`}
              className="px-5 py-2.5 rounded-full border border-[#DDDAD1] bg-white label-caps hover:border-[#0E1621]"
            >
              View on Segment Page
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedResult(null);
                setDescription("");
                setUploadedImageKey(null);
                setUploadedPublicUrl(null);
                setAiAnalysis(null);
              }}
              className="px-5 py-2.5 rounded-full border border-[#DDDAD1] label-caps"
            >
              Submit Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6 bg-white border border-[#DDDAD1] p-6 sm:p-8">
            {error && (
              <div
                role="alert"
                className="border border-[#B91C1C]/40 bg-[#B91C1C]/10 p-3.5 text-xs text-[#991B1B]"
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
              <span className="text-xs text-[#0E1621] leading-relaxed">
                <strong>Street Evidence Consent:</strong> I confirm this
                submission reflects street infrastructure (avoiding private
                faces/PII) and consent to attaching location coordinates.
              </span>
            </label>

            <div className="space-y-2">
              <label htmlFor="seg-select" className="block label-caps">
                1. Affected Street Segment
              </label>
              <select
                id="seg-select"
                value={segmentId}
                onChange={(e) => handleSegmentChange(e.target.value)}
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm"
              >
                {initialSegId.startsWith("city-seg-") && (
                  <option value={initialSegId}>
                    {initialSegName || "Live City Street Segment"} (LIVE OSM STREET)
                  </option>
                )}
                {segments.map((s) => (
                  <option key={s.segmentId} value={s.segmentId}>
                    {s.name} ({s.verificationStatus})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="cat-select" className="block label-caps">
                  2. Barrier Category
                </label>
                <select
                  id="cat-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BarrierCategory)}
                  className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm"
                >
                  {BARRIER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="block label-caps">3. Coordinates (WGS84)</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    aria-label="Selected longitude and latitude"
                    value={`${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}`}
                    className="w-full border border-[#DDDAD1] bg-[#ECEAE3] px-3 py-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleGetGps}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-2.5 border border-[#DDDAD1] hover:border-[#0E1621] text-xs font-medium"
                  >
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>GPS</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="desc-input" className="block label-caps">
                4. Physical Description
              </label>
              <textarea
                id="desc-input"
                rows={3}
                required
                minLength={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what blocks passage (e.g., parked construction barricade leaving <0.6m footpath width)."
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="width-input" className="block label-caps">
                  Measured Usable Width (m, optional)
                </label>
                <input
                  id="width-input"
                  type="number"
                  step="0.05"
                  min="0.2"
                  max="10"
                  placeholder="Leave blank if UNKNOWN"
                  value={usableWidth}
                  onChange={(e) => setUsableWidth(e.target.value)}
                  className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="incline-input" className="block label-caps">
                  Measured Incline (%, optional)
                </label>
                <input
                  id="incline-input"
                  type="number"
                  step="0.5"
                  min="0"
                  max="45"
                  placeholder="Leave blank if UNKNOWN"
                  value={inclinePct}
                  onChange={(e) => setInclinePct(e.target.value)}
                  className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#DDDAD1]">
              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTemporary}
                  onChange={(e) => setIsTemporary(e.target.checked)}
                  className="accent-[#0D7377]"
                />
                <span>Temporary obstruction (auto-expires)</span>
              </label>
              {isTemporary && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="hours-input">Validity (hours):</label>
                  <input
                    id="hours-input"
                    type="number"
                    min="1"
                    max="720"
                    value={validityHours}
                    onChange={(e) => setValidityHours(Number(e.target.value))}
                    className="w-20 border border-[#DDDAD1] px-2 py-1"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#0E1621] text-white py-3.5 px-6 label-caps hover:bg-[#0D7377] transition-colors disabled:opacity-50"
            >
              {submitting ? "Submitting Report..." : "Submit Barrier Evidence"}
            </button>
          </div>

          {/* Right Column: Paste / Drop / Camera Upload + PATH Vision */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#DDDAD1] p-6">
              <PhotoDropPasteZone
                consentGiven={consentGiven}
                onRequireConsent={() =>
                  setError("Check consent before attaching a photograph.")
                }
                categoryHint={category}
                segmentName={currentSegName}
                onUploaded={(res) => {
                  setError(null);
                  setUploadedImageKey(res.imageKey);
                  setUploadedPublicUrl(res.publicUrl);
                  setAiAnalysis(res.aiAnalysis);
                  if (res.aiAnalysis?.suggestedCategory) {
                    setCategory(res.aiAnalysis.suggestedCategory);
                  }
                }}
              />
            </div>

            {aiAnalysis && (
              <div className="bg-[#0E1621] text-[#F6F5F1] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="label-caps text-[#45B7BF] inline-flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PATH VISION TRIAGE</span>
                  </span>
                  <span className="text-[11px] uppercase tracking-[0.1em] text-[#9AA5B1]">
                    {aiAnalysis.status}
                  </span>
                </div>
                <p className="text-xs text-[#D1D7DD]">
                  {aiAnalysis.visibleObstacleDescription}
                </p>
                <p className="text-[11px] text-[#9AA5B1]">
                  Model: {aiAnalysis.modelName} · Confidence:{" "}
                  {aiAnalysis.detectionConfidence !== null
                    ? `${Math.round(aiAnalysis.detectionConfidence * 100)}%`
                    : "N/A (Manual Verification Mode)"}
                </p>
                <div className="pt-2 border-t border-white/10 space-y-1">
                  <p className="label-caps text-[10px] text-[#45B7BF]">
                    HUMAN VERIFICATION QUESTIONS
                  </p>
                  <ul className="list-disc list-inside text-xs text-[#D1D7DD] space-y-1">
                    {aiAnalysis.questionsForHumanVerification.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-[#9AA5B1] italic">
                  {aiAnalysis.limitationsNote}
                </p>
              </div>
            )}
          </div>
        </form>
      )}
    </main>
  );
}

export default function ReportPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <Suspense
        fallback={
          <div className="flex-1 max-w-6xl mx-auto p-10 text-sm text-[#5A626A]">
            Loading reporting form...
          </div>
        }
      >
        <ReportFormInner />
      </Suspense>
      <RaahiFooter />
    </div>
  );
}
