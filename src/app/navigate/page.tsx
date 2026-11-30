"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Navigation,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PilotMap } from "@/components/PilotMap";
import { PathLogo } from "@/components/PathLogo";
import { SegmentStatusBadge } from "@/components/StatusBadge";
import type { CopilotAction } from "@/app/api/v1/assistant/route";
import type {
  EvaluatedRoute,
  GraphNode,
  GraphSegment,
  MobilityProfileType,
  RouteCalculationResponse,
} from "@/lib/types/raahi";
import { DEFAULT_PROFILES } from "@/lib/geospatial/profiles";

const PRESET_SCENARIOS: Array<{
  title: string;
  origin: string;
  dest: string;
  profile: MobilityProfileType;
  note: string;
}> = [
  {
    title: "Main Gate → Lecture Hall Complex",
    origin: "node-main-gate",
    dest: "node-infinite-east",
    profile: "manual_wheelchair",
    note: "Bypasses 16-step footbridge via Y-Point step-free ramp.",
  },
  {
    title: "Main Gate → Campus Hospital",
    origin: "node-main-gate",
    dest: "node-hospital",
    profile: "powered_wheelchair",
    note: "Continuous wide ramp corridor to emergency healthcare access.",
  },
  {
    title: "Central Library → Powai Lakefront",
    origin: "node-library",
    dest: "node-powai-lake-path",
    profile: "manual_wheelchair",
    note: "Demonstrates explicit UNKNOWN segment warning & no false safety.",
  },
  {
    title: "Hostel 12 → Lakefront (Blocked Check)",
    origin: "node-hostel-12",
    dest: "node-powai-lake-path",
    profile: "powered_wheelchair",
    note: "Triggers 'No fully verified accessible route is currently available.'",
  },
];

function RouteComparisonCard({
  route,
  isPrimary,
  onSelectSegment,
}: {
  route: EvaluatedRoute;
  isPrimary: boolean;
  onSelectSegment: (id: string) => void;
}) {
  const coveragePct = Math.round(route.evidenceCoverageRatio * 100);
  const isDisqualified = route.classification === "DISQUALIFIED_SHORTER";

  return (
    <article
      className={`border p-6 space-y-5 transition-colors ${
        isDisqualified
          ? "border-[#B91C1C]/40 bg-[#B91C1C]/[0.03]"
          : isPrimary
          ? "border-[#0D7377] bg-white shadow-sm"
          : "border-[#DDDAD1] bg-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="label-caps text-[11px] text-[#5A626A]">
            {route.classification.replace(/_/g, " ")}
          </p>
          <h3 className="text-xl font-light tracking-tight text-[#0E1621]">
            {route.label}
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium uppercase tracking-[0.1em] border ${
            isDisqualified
              ? "bg-[#B91C1C]/10 text-[#991B1B] border-[#B91C1C]/30"
              : route.fullyVerified
              ? "bg-[#0D7377]/10 text-[#0A5A5E] border-[#0D7377]/30"
              : "bg-[#B45309]/10 text-[#92400E] border-[#B45309]/30"
          }`}
        >
          {isDisqualified ? (
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
          ) : route.fullyVerified ? (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {isDisqualified
              ? "Incompatible Barrier"
              : route.fullyVerified
              ? "Verified Eligible"
              : "Unverified Sections"}
          </span>
        </span>
      </div>

      <p className="text-sm text-[#0E1621] leading-relaxed">
        {route.explanationSummary}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#DDDAD1] text-sm">
        <div>
          <p className="label-caps text-[10px] text-[#5A626A]">DISTANCE</p>
          <p className="text-xl font-light mt-0.5">{route.totalDistanceMeters} m</p>
        </div>
        <div>
          <p className="label-caps text-[10px] text-[#5A626A]">EST. DURATION</p>
          <p className="text-xl font-light mt-0.5">
            {route.estimatedDurationMinutes} min
          </p>
        </div>
        <div>
          <p className="label-caps text-[10px] text-[#5A626A]">VERIFIED LENGTH</p>
          <p className="text-xl font-light mt-0.5 text-[#0D7377]">
            {route.verifiedLengthMeters} m
          </p>
        </div>
        <div>
          <p className="label-caps text-[10px] text-[#5A626A]">UNKNOWN LENGTH</p>
          <p className="text-xl font-light mt-0.5 text-[#B45309]">
            {route.unknownLengthMeters} m
          </p>
        </div>
      </div>

      {/* Evidence Coverage Bar — Explicitly NOT presented as accessibility percentage */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <span className="font-medium uppercase tracking-[0.08em] text-[#5A626A]">
            KNOWN EVIDENCE COVERAGE (NOT ACCESSIBILITY %)
          </span>
          <span className="font-medium text-[#0E1621]">{coveragePct}% known</span>
        </div>
        <div className="h-1 bg-[#ECEAE3]">
          <div
            className={`h-full ${
              isDisqualified ? "bg-[#B91C1C]" : "bg-[#0D7377]"
            }`}
            style={{ width: `${coveragePct}%` }}
          />
        </div>
      </div>

      {route.criticalBarriers.length > 0 && (
        <div className="bg-[#B91C1C]/5 border border-[#B91C1C]/25 p-3.5 space-y-1">
          <p className="label-caps text-[11px] text-[#991B1B]">
            CRITICAL BARRIERS DETECTED
          </p>
          <ul className="list-disc list-inside text-xs text-[#7F1D1D] space-y-1">
            {route.criticalBarriers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      {route.warnings.length > 0 && (
        <div className="bg-[#B45309]/5 border border-[#B45309]/25 p-3.5 space-y-1">
          <p className="label-caps text-[11px] text-[#92400E]">
            IMPORTANT WARNINGS & UNCERTAINTIES
          </p>
          <ul className="list-disc list-inside text-xs text-[#78350F] space-y-1">
            {route.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DDDAD1] text-xs text-[#5A626A]">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            Latest observation:{" "}
            {route.newestObservationAt
              ? route.newestObservationAt.slice(0, 10)
              : "None recorded"}
          </span>
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              route.segments[0] && onSelectSegment(route.segments[0].segment.segmentId)
            }
            className="underline hover:text-[#0E1621]"
          >
            Inspect First Segment
          </button>
          <Link
            href={`/navigate/route/${route.routeId}`}
            className="inline-flex items-center gap-1 font-medium text-[#0D7377] hover:underline"
          >
            <span>Full Segment Breakdown</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function NavigateInner() {
  const searchParams = useSearchParams();
  const qpOrigin = searchParams.get("origin");
  const qpDest = searchParams.get("dest");
  const qpProfile = searchParams.get("profile") as MobilityProfileType | null;

  const initialOrigin = qpOrigin || "node-main-gate";
  const initialDest = qpDest || "node-infinite-east";
  const initialProfile: MobilityProfileType =
    qpProfile &&
    ["manual_wheelchair", "powered_wheelchair", "limited_mobility"].includes(
      qpProfile
    )
      ? qpProfile
      : "manual_wheelchair";

  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [segments, setSegments] = useState<GraphSegment[]>([]);
  const [profileType, setProfileType] =
    useState<MobilityProfileType>(initialProfile);
  const [originNodeId, setOriginNodeId] = useState(initialOrigin);
  const [destinationNodeId, setDestinationNodeId] = useState(initialDest);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [routeResult, setRouteResult] = useState<RouteCalculationResponse | null>(
    null
  );
  const [loadingGraph, setLoadingGraph] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraphAndRoute = useCallback(
    async (
      prof: MobilityProfileType,
      orig: string,
      dest: string
    ) => {
      setCalculating(true);
      setError(null);
      try {
        const gRes = await fetch(`/api/v1/graph?profile=${prof}`);
        if (!gRes.ok) throw new Error("Failed to load pedestrian graph.");
        const gData = await gRes.json();
        setNodes(gData.nodes);
        setSegments(gData.segments);

        const rRes = await fetch("/api/v1/routes/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originNodeId: orig,
            destinationNodeId: dest,
            profileType: prof,
          }),
        });
        const rData = await rRes.json();
        if (!rRes.ok) throw new Error(rData.error || "Routing failed.");
        setRouteResult(rData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error calculating route.");
      } finally {
        setLoadingGraph(false);
        setCalculating(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const gRes = await fetch(`/api/v1/graph?profile=${initialProfile}`);
        const gData = await gRes.json();
        const rRes = await fetch("/api/v1/routes/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originNodeId: initialOrigin,
            destinationNodeId: initialDest,
            profileType: initialProfile,
          }),
        });
        const rData = await rRes.json();
        if (!active) return;
        setNodes(gData.nodes || []);
        setSegments(gData.segments || []);
        setProfileType(initialProfile);
        setOriginNodeId(initialOrigin);
        setDestinationNodeId(initialDest);
        setRouteResult(rData);
      } catch {
        if (active) setError("Failed to initialize pilot route.");
      } finally {
        if (active) setLoadingGraph(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialOrigin, initialDest, initialProfile]);

  useEffect(() => {
    const applyAction = (act: CopilotAction) => {
      if (act.type !== "SET_ROUTE") return;
      const nextProf = act.profileType ?? profileType;
      const nextOrig = act.originNodeId ?? originNodeId;
      const nextDest = act.destinationNodeId ?? destinationNodeId;
      if (nextOrig === nextDest) return;
      setProfileType(nextProf);
      setOriginNodeId(nextOrig);
      setDestinationNodeId(nextDest);
      void loadGraphAndRoute(nextProf, nextOrig, nextDest);
    };

    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<CopilotAction>).detail;
      if (detail) applyAction(detail);
    };
    window.addEventListener("path:copilot-action", handler);
    return () => window.removeEventListener("path:copilot-action", handler);
  }, [profileType, originNodeId, destinationNodeId, loadGraphAndRoute]);

  const selectedSegment = segments.find(
    (s) => s.segmentId === selectedSegmentId
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Page Title & Controls */}
        <div className="grid lg:grid-cols-12 gap-8 items-end border-b border-[#DDDAD1] pb-8">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-3">
              <PathLogo size={20} variant="dark" markOnly />
              <span className="label-caps text-[#027E90]">PATH NAVIGATE</span>
              <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
              <span className="label-caps text-[#5A626A]">
                JOURNEY CONTINUITY ENGINE
              </span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
              Plan a profile-verified pedestrian journey.
            </h1>
            <p className="text-[15px] text-[#5A626A] max-w-2xl">
              PATH evaluates connected sidewalk continuity against your
              mobility profile, excludes verified hard barriers, and discloses
              every unknown segment rather than averaging scores.
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#DDDAD1] bg-white hover:border-[#0E1621] text-xs font-medium uppercase tracking-[0.1em]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Customize Thresholds</span>
            </Link>
            <button
              type="button"
              onClick={() =>
                loadGraphAndRoute(profileType, originNodeId, destinationNodeId)
              }
              disabled={calculating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E1621] text-white hover:bg-[#0D7377] text-xs font-medium uppercase tracking-[0.12em] transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${calculating ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{calculating ? "Evaluating..." : "Recalculate"}</span>
            </button>
          </div>
        </div>

        {/* Route Planner Form + Preset Judge Scenarios */}
        <section
          aria-label="Route configuration"
          className="grid lg:grid-cols-12 gap-8"
        >
          <div className="lg:col-span-4 space-y-6 bg-white border border-[#DDDAD1] p-6">
            <div className="space-y-2">
              <label
                htmlFor="profile-select"
                className="block label-caps text-[#0E1621]"
              >
                1. Mobility Profile
              </label>
              <select
                id="profile-select"
                value={profileType}
                onChange={(e) => {
                  const next = e.target.value as MobilityProfileType;
                  setProfileType(next);
                  loadGraphAndRoute(next, originNodeId, destinationNodeId);
                }}
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm text-[#0E1621]"
              >
                {Object.values(DEFAULT_PROFILES).map((p) => (
                  <option key={p.profileType} value={p.profileType}>
                    {p.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-[#5A626A] leading-relaxed">
                {DEFAULT_PROFILES[profileType].description}
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="origin-select"
                className="block label-caps text-[#0E1621]"
              >
                2. Starting Location
              </label>
              <select
                id="origin-select"
                value={originNodeId}
                onChange={(e) => setOriginNodeId(e.target.value)}
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm text-[#0E1621]"
              >
                {nodes.map((n) => (
                  <option key={n.nodeId} value={n.nodeId}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="dest-select"
                className="block label-caps text-[#0E1621]"
              >
                3. Destination
              </label>
              <select
                id="dest-select"
                value={destinationNodeId}
                onChange={(e) => setDestinationNodeId(e.target.value)}
                className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2.5 text-sm text-[#0E1621]"
              >
                {nodes.map((n) => (
                  <option key={n.nodeId} value={n.nodeId}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                loadGraphAndRoute(profileType, originNodeId, destinationNodeId)
              }
              disabled={calculating || originNodeId === destinationNodeId}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0D7377] text-white py-3 px-5 label-caps hover:bg-[#09595C] transition-colors disabled:opacity-50"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              <span>Calculate Accessible Route</span>
            </button>

            <div className="pt-4 border-t border-[#DDDAD1] space-y-2.5">
              <p className="label-caps text-[11px] text-[#5A626A]">
                QUICK PILOT SCENARIOS
              </p>
              {PRESET_SCENARIOS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => {
                    setProfileType(preset.profile);
                    setOriginNodeId(preset.origin);
                    setDestinationNodeId(preset.dest);
                    loadGraphAndRoute(preset.profile, preset.origin, preset.dest);
                  }}
                  className="w-full text-left p-3 border border-[#DDDAD1] hover:border-[#0D7377] bg-[#F6F5F1]/60 transition-colors space-y-0.5"
                >
                  <p className="text-xs font-medium text-[#0E1621]">
                    {preset.title}
                  </p>
                  <p className="text-[11px] text-[#5A626A]">{preset.note}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            {error && (
              <div
                role="alert"
                className="border border-[#B91C1C]/40 bg-[#B91C1C]/10 p-4 text-sm text-[#991B1B]"
              >
                {error}
              </div>
            )}

            {loadingGraph ? (
              <div className="h-[500px] border border-[#DDDAD1] bg-[#ECEAE3] flex items-center justify-center text-sm text-[#5A626A]">
                Loading PATH Accessibility Graph...
              </div>
            ) : (
              <PilotMap
                nodes={nodes}
                segments={segments}
                originNodeId={originNodeId}
                destinationNodeId={destinationNodeId}
                recommendedRoute={routeResult?.recommendedRoute}
                alternativeRoute={routeResult?.alternativeRoutes[0]}
                disqualifiedRoute={routeResult?.disqualifiedShorterRoutes[0]}
                selectedSegmentId={selectedSegmentId}
                onSelectSegment={setSelectedSegmentId}
                onPickOriginNode={(nid) => {
                  if (nid !== destinationNodeId) {
                    setOriginNodeId(nid);
                    loadGraphAndRoute(profileType, nid, destinationNodeId);
                  }
                }}
                onPickDestinationNode={(nid) => {
                  if (nid !== originNodeId) {
                    setDestinationNodeId(nid);
                    loadGraphAndRoute(profileType, originNodeId, nid);
                  }
                }}
              />
            )}

            {/* Selected Segment Inspector Bar */}
            {selectedSegment && (
              <div className="bg-white border border-[#0E1621] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-lg font-medium text-[#0E1621]">
                        {selectedSegment.name}
                      </h2>
                      <SegmentStatusBadge
                        status={selectedSegment.verificationStatus}
                      />
                    </div>
                    <p className="text-xs text-[#5A626A]">
                      Length: {selectedSegment.segmentLength}m · Width:{" "}
                      {selectedSegment.measuredWidth !== null
                        ? `${selectedSegment.measuredWidth}m`
                        : "UNKNOWN"}{" "}
                      · Incline:{" "}
                      {selectedSegment.measuredIncline !== null
                        ? `${selectedSegment.measuredIncline}%`
                        : "UNKNOWN"}{" "}
                      · Surface: {selectedSegment.surface}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/navigate/segment/${selectedSegment.segmentId}`}
                      className="px-4 py-2 border border-[#DDDAD1] text-xs font-medium uppercase tracking-[0.1em] hover:border-[#0E1621]"
                    >
                      Inspect & Add Photos
                    </Link>
                    <Link
                      href={`/report?segmentId=${selectedSegment.segmentId}`}
                      className="px-4 py-2 bg-[#0E1621] text-white text-xs font-medium uppercase tracking-[0.1em] hover:bg-[#B91C1C] transition-colors"
                    >
                      Report Obstruction
                    </Link>
                  </div>
                </div>
                {selectedSegment.photoKeys &&
                  selectedSegment.photoKeys.length > 0 && (
                    <div className="flex gap-3 overflow-x-auto pt-2 border-t border-[#DDDAD1]">
                      {selectedSegment.photoKeys.map((k) => (
                        <img
                          key={k}
                          src={`/api/v1/evidence/public/${k}`}
                          alt={`Street photo of ${selectedSegment.name}`}
                          className="h-24 w-36 object-cover border border-[#DDDAD1] shrink-0"
                        />
                      ))}
                    </div>
                  )}
              </div>
            )}
          </div>
        </section>

        {/* Route Results & Continuity Explainability */}
        {routeResult && (
          <section aria-label="Route evaluation results" className="space-y-6">
            {/* Explicit NO_VERIFIED_ROUTE or Active Route Summary Banner */}
            <div
              role="status"
              className={`border p-6 space-y-2 ${
                routeResult.status === "NO_VERIFIED_ROUTE"
                  ? "border-[#B45309] bg-[#B45309]/10"
                  : "border-[#0D7377] bg-white"
              }`}
            >
              <div className="flex items-center gap-2">
                {routeResult.status === "NO_VERIFIED_ROUTE" ? (
                  <AlertTriangle
                    className="w-5 h-5 text-[#92400E]"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="w-5 h-5 text-[#0D7377]"
                    aria-hidden="true"
                  />
                )}
                <span className="label-caps text-[#0E1621]">
                  {routeResult.status === "NO_VERIFIED_ROUTE"
                    ? "NO FULLY VERIFIED ROUTE AVAILABLE"
                    : "VERIFIED STEP-FREE ROUTE AVAILABLE"}
                </span>
              </div>
              <p className="text-base font-normal text-[#0E1621]">
                {routeResult.primaryMessage}
              </p>
              <p className="text-xs text-[#5A626A] flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{routeResult.safetyDisclaimer}</span>
              </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {routeResult.recommendedRoute && (
                <RouteComparisonCard
                  route={routeResult.recommendedRoute}
                  isPrimary
                  onSelectSegment={setSelectedSegmentId}
                />
              )}

              {routeResult.alternativeRoutes.map((alt) => (
                <RouteComparisonCard
                  key={alt.routeId}
                  route={alt}
                  isPrimary={false}
                  onSelectSegment={setSelectedSegmentId}
                />
              ))}

              {routeResult.disqualifiedShorterRoutes.map((disq) => (
                <RouteComparisonCard
                  key={disq.routeId}
                  route={disq}
                  isPrimary={false}
                  onSelectSegment={setSelectedSegmentId}
                />
              ))}
            </div>

            {/* Segment-by-Segment Walkthrough of Primary or Best-Known Route */}
            {(routeResult.recommendedRoute ?? routeResult.alternativeRoutes[0]) && (
              <div className="bg-white border border-[#DDDAD1] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-light tracking-tight">
                    Segment-by-Segment Continuity Ledger
                  </h2>
                  <span className="label-caps text-[#5A626A]">
                    CLICK ANY SEGMENT TO REPORT OR INSPECT
                  </span>
                </div>
                <ol className="divide-y divide-[#DDDAD1]">
                  {(
                    routeResult.recommendedRoute ??
                    routeResult.alternativeRoutes[0]
                  ).segments.map(({ segment, evaluation }, idx) => (
                    <li
                      key={segment.segmentId}
                      className="py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="label-caps text-[#5A626A]">
                            0{idx + 1}
                          </span>
                          <span className="font-medium text-[#0E1621]">
                            {segment.name}
                          </span>
                          <SegmentStatusBadge
                            status={evaluation.effectiveStatus}
                          />
                        </div>
                        <p className="text-xs text-[#5A626A]">
                          {segment.segmentLength}m · Type:{" "}
                          {segment.pedestrianPathType} · Surface:{" "}
                          {segment.surface} · Width:{" "}
                          {segment.measuredWidth !== null
                            ? `${segment.measuredWidth}m`
                            : "UNKNOWN"}{" "}
                          · Incline:{" "}
                          {segment.measuredIncline !== null
                            ? `${segment.measuredIncline}%`
                            : "UNKNOWN"}
                        </p>
                        {evaluation.warnings.map((w) => (
                          <p key={w} className="text-xs text-[#92400E]">
                            Warning: {w}
                          </p>
                        ))}
                      </div>
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/navigate/segment/${segment.segmentId}`}
                          className="text-xs font-medium uppercase tracking-[0.1em] text-[#0D7377] hover:underline"
                        >
                          Evidence
                        </Link>
                        <Link
                          href={`/report?segmentId=${segment.segmentId}`}
                          className="text-xs font-medium uppercase tracking-[0.1em] text-[#0E1621] border border-[#DDDAD1] px-3 py-1.5 hover:border-[#B91C1C] hover:text-[#B91C1C]"
                        >
                          Report Obstruction
                        </Link>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        )}
      </main>

      <RaahiFooter />
    </div>
  );
}

export default function NavigatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F5F1] flex items-center justify-center text-sm text-[#5A626A]">
          Loading PATH Navigate...
        </div>
      }
    >
      <NavigateInner />
    </Suspense>
  );
}
