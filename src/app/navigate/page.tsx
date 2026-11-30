"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  FileText,
  Info,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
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
import { CITY_BOUNDS } from "@/lib/geospatial/pilot-graph";
import {
  CITYWIDE_PLACES,
  METRO_BBOX,
  type CityPlace,
} from "@/lib/geospatial/city-places";
import type { CityEndpoint } from "@/lib/routing/city-router";

type CityKey = "bengaluru" | "mumbai";
type ViewScope = "bengaluru_all" | "bengaluru_cbd" | "mumbai_all" | "mumbai_powai";

const PRESET_SCENARIOS: Array<{
  city: CityKey;
  title: string;
  origin: string;
  dest: string;
  customOrig?: CityEndpoint;
  customDest?: CityEndpoint;
  profile: MobilityProfileType;
  note: string;
}> = [
  {
    city: "bengaluru",
    title: "Majestic → Church Street & MG Road Metro",
    origin: "blr-majestic",
    dest: "blr-church-east",
    profile: "manual_wheelchair",
    note: "Continuous step-free Namma Metro + Cubbon Park + TenderSURE tactile corridor.",
  },
  {
    city: "bengaluru",
    title: "Koramangala 4th Block → Indiranagar 100ft Rd",
    origin: "city-origin",
    dest: "city-dest",
    customOrig: {
      label: "Koramangala 4th Block & Sony World",
      coordinates: [77.6271, 12.9352],
      city: "bengaluru",
    },
    customDest: {
      label: "Indiranagar Metro & CMH Road",
      coordinates: [77.6387, 12.9784],
      city: "bengaluru",
      nodeId: "blr-indiranagar-metro",
    },
    profile: "powered_wheelchair",
    note: "Live full-city Bengaluru street route connecting South-East to East Bengaluru.",
  },
  {
    city: "bengaluru",
    title: "Whitefield ITPL → HAL Manipal Hospital",
    origin: "city-origin",
    dest: "city-dest",
    customOrig: {
      label: "Whitefield ITPL & Pattandur Metro",
      coordinates: [77.7366, 12.985],
      city: "bengaluru",
    },
    customDest: {
      label: "Manipal Hospital (HAL Old Airport Rd)",
      coordinates: [77.6486, 12.9592],
      city: "bengaluru",
    },
    profile: "manual_wheelchair",
    note: "Evaluates East Bengaluru arterial crossings and hospital step-free drops.",
  },
  {
    city: "bengaluru",
    title: "Majestic → Brigade Rd (Bypass Flyover Stairs)",
    origin: "blr-majestic",
    dest: "blr-brigade",
    profile: "powered_wheelchair",
    note: "Disqualifies 18-step Richmond subway and routes via Cubbon & Church St.",
  },
  {
    city: "mumbai",
    title: "Main Gate → Lecture Hall Complex (IITB Powai)",
    origin: "node-main-gate",
    dest: "node-infinite-east",
    profile: "manual_wheelchair",
    note: "Bypasses 16-step footbridge via Y-Point step-free ramp.",
  },
  {
    city: "mumbai",
    title: "CSMT Terminus → Gateway of India (Colaba)",
    origin: "city-origin",
    dest: "city-dest",
    customOrig: {
      label: "CSMT (Chhatrapati Shivaji Maharaj Terminus)",
      coordinates: [72.8347, 18.9398],
      city: "mumbai",
    },
    customDest: {
      label: "Gateway of India & Taj Plaza (Colaba)",
      coordinates: [72.8347, 18.922],
      city: "mumbai",
    },
    profile: "manual_wheelchair",
    note: "Live South Mumbai heritage corridor via Kala Ghoda & Colaba.",
  },
  {
    city: "mumbai",
    title: "Bandra Station → Lilavati Hospital Promenade",
    origin: "city-origin",
    dest: "city-dest",
    customOrig: {
      label: "Bandra Station, Linking Rd & Bandstand",
      coordinates: [72.8295, 19.0544],
      city: "mumbai",
    },
    customDest: {
      label: "Lilavati Hospital & Reclamation",
      coordinates: [72.8286, 19.0509],
      city: "mumbai",
    },
    profile: "limited_mobility",
    note: "Live Western Suburbs route evaluating Bandra Reclamation kerbs.",
  },
  {
    city: "mumbai",
    title: "Main Gate → Campus Hospital",
    origin: "node-main-gate",
    dest: "node-hospital",
    profile: "powered_wheelchair",
    note: "Continuous wide ramp corridor to emergency healthcare access.",
  },
];

const CORRIDOR_GALLERY: Record<
  CityKey,
  Array<{ title: string; subtitle: string; image: string; href: string }>
> = {
  bengaluru: [
    {
      title: "Church Street TenderSURE Promenade",
      subtitle: "3.0 m wide granite paving · continuous tactile tiles",
      image: "/images/tactile-kerb.jpg",
      href: "/navigate/segment/seg-blr-church-street",
    },
    {
      title: "Cubbon Park Vehicle-Free Corridor",
      subtitle: "Level shaded path · Namma Metro lift access",
      image: "/images/wheelchair-promenade.jpg",
      href: "/navigate/segment/seg-blr-cubbon-walk",
    },
    {
      title: "12th Main Indiranagar Accessible Link",
      subtitle: "Bypasses 100ft Road two-wheeler pinch points",
      image: "/images/powered-mobility.jpg",
      href: "/navigate/segment/seg-blr-indiranagar-12main",
    },
  ],
  mumbai: [
    {
      title: "Y-Point Step-Free Garden Ramp",
      subtitle: "1.85 m wide · 5.8% gentle gradient",
      image: "/images/campus-ramp.jpg",
      href: "/navigate/segment/seg-ypoint-ramp",
    },
    {
      title: "Main Gate Footbridge Stairs (Barrier)",
      subtitle: "16 concrete steps · automatically disqualified",
      image: "/images/stair-barrier.jpg",
      href: "/navigate/segment/seg-main-stairs",
    },
    {
      title: "Infinite Corridor Accessible Spine",
      subtitle: "Covered level arcade to Lecture Hall Complex",
      image: "/images/hero-corridor.jpg",
      href: "/navigate/segment/seg-infinite-west-mid",
    },
  ],
};

function triggerBlobDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadRouteGeoJson(route: EvaluatedRoute, result: RouteCalculationResponse) {
  const fc = {
    type: "FeatureCollection",
    properties: {
      generator: "PATH — The Journey Continuity Engine",
      profile: result.profileType,
      origin: result.originNode.label,
      destination: result.destinationNode.label,
      totalDistanceMeters: route.totalDistanceMeters,
      verifiedLengthMeters: route.verifiedLengthMeters,
      unknownLengthMeters: route.unknownLengthMeters,
      calculatedAt: result.calculatedAt,
    },
    features: [
      {
        type: "Feature",
        geometry: route.geometry,
        properties: {
          kind: "complete_route",
          label: route.label,
          classification: route.classification,
        },
      },
      ...route.segments.map(({ segment, evaluation }) => ({
        type: "Feature",
        geometry: segment.geometry,
        properties: {
          segmentId: segment.segmentId,
          name: segment.name,
          status: evaluation.effectiveStatus,
          lengthMeters: segment.segmentLength,
          measuredWidthMeters: segment.measuredWidth,
          measuredInclinePct: segment.measuredIncline,
          surface: segment.surface,
        },
      })),
    ],
  };
  triggerBlobDownload(
    `path-route-${route.routeId}.geojson`,
    JSON.stringify(fc, null, 2),
    "application/geo+json"
  );
}

function downloadRouteGpx(route: EvaluatedRoute, result: RouteCalculationResponse) {
  const trkpts = route.geometry.coordinates
    .map(([lng, lat]) => `      <trkpt lat="${lat}" lon="${lng}"></trkpt>`)
    .join("\n");
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="PATH Continuity Engine">
  <metadata>
    <name>${result.originNode.label} to ${result.destinationNode.label}</name>
    <desc>Profile: ${result.profileType} | Distance: ${route.totalDistanceMeters}m</desc>
  </metadata>
  <trk>
    <name>${route.label}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
  triggerBlobDownload(
    `path-route-${route.routeId}.gpx`,
    gpx,
    "application/gpx+xml"
  );
}

function downloadRouteBrief(route: EvaluatedRoute, result: RouteCalculationResponse) {
  const lines = [
    "PATH — OFFLINE ACCESSIBLE ROUTE BRIEF",
    "========================================",
    `Origin:      ${result.originNode.label}`,
    `Destination: ${result.destinationNode.label}`,
    `Profile:     ${result.profileType.replace("_", " ").toUpperCase()}`,
    `Status:      ${route.classification} (${route.totalDistanceMeters} m, ~${route.estimatedDurationMinutes} min)`,
    `Verified:    ${route.verifiedLengthMeters} m | Unknown: ${route.unknownLengthMeters} m`,
    `Generated:   ${result.calculatedAt}`,
    "",
    "SUMMARY:",
    route.explanationSummary,
    "",
    "STEP-BY-STEP CORRIDOR LEDGER:",
    ...route.segments.map(
      ({ segment, evaluation }, idx) =>
        `${idx + 1}. ${segment.name} [${evaluation.effectiveStatus}] — ${segment.segmentLength}m | Surface: ${segment.surface} | Width: ${
          segment.measuredWidth !== null ? `${segment.measuredWidth}m` : "UNKNOWN"
        } | Incline: ${
          segment.measuredIncline !== null ? `${segment.measuredIncline}%` : "UNKNOWN"
        }`
    ),
    "",
    "SAFETY NOTICE:",
    result.safetyDisclaimer,
  ];
  triggerBlobDownload(
    `path-guide-${route.routeId}.txt`,
    lines.join("\n"),
    "text/plain;charset=utf-8"
  );
}

function PlaceSearchInput({
  id,
  label,
  city,
  valueText,
  onSelectPlace,
  onUseGps,
}: {
  id: string;
  label: string;
  city: CityKey;
  valueText: string;
  onSelectPlace: (place: CityPlace) => void;
  onUseGps?: () => void;
}) {
  const [draftQuery, setDraftQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<CityPlace[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/v1/places/search?q=${encodeURIComponent(draftQuery)}&city=${city}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(data.places || []);
        }
      } catch {
        // Ignore abort errors
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draftQuery, city, open]);

  return (
    <div className="relative space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block label-caps text-[#0E1621]">
          {label}
        </label>
        {onUseGps && (
          <button
            type="button"
            onClick={onUseGps}
            className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#027E90] hover:underline"
          >
            <LocateFixed className="w-3 h-3" aria-hidden="true" />
            <span>My GPS</span>
          </button>
        )}
      </div>
      <div className="relative flex items-center">
        <Search
          className="w-3.5 h-3.5 text-[#5A626A] absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={open ? draftQuery : valueText}
          onFocus={() => {
            setDraftQuery("");
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setDraftQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={`Search anywhere in ${city === "bengaluru" ? "Bengaluru" : "Mumbai"}...`}
          className="w-full border border-[#DDDAD1] bg-[#F6F5F1] pl-8 pr-3 py-2.5 text-sm text-[#0E1621] focus:outline-none focus:border-[#027E90]"
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto bg-white border border-[#0E1621] shadow-xl divide-y divide-[#ECEAE3]">
          {searching && results.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#5A626A]">
              Searching streets, metros & hospitals...
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#5A626A]">
              Type any street, metro, mall, or hospital in {city === "bengaluru" ? "Bengaluru" : "Mumbai"}.
            </div>
          ) : (
            results.map((pl) => (
              <button
                key={pl.placeId}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setDraftQuery(pl.name);
                  setOpen(false);
                  onSelectPlace(pl);
                }}
                className="w-full text-left px-3 py-2.5 hover:bg-[#F6F5F1] transition-colors flex items-start gap-2.5"
              >
                <MapPin
                  className="w-3.5 h-3.5 text-[#027E90] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#0E1621] truncate">
                    {pl.name}
                  </p>
                  <p className="text-[10px] text-[#5A626A] truncate">
                    {pl.zone} · {pl.category.replace("_", " ")}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function RouteComparisonCard({
  route,
  result,
  isPrimary,
  onSelectSegment,
}: {
  route: EvaluatedRoute;
  result: RouteCalculationResponse;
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
          ? "border-[#027E90] bg-white shadow-sm"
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
              ? "bg-[#027E90]/10 text-[#025E6B] border-[#027E90]/30"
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
              : "OSM + Field Audit Pending"}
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
          <p className="text-xl font-light mt-0.5 text-[#027E90]">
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
              isDisqualified ? "bg-[#B91C1C]" : "bg-[#027E90]"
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
            {route.warnings.map((w: string) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DDDAD1] text-xs text-[#5A626A]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadRouteGeoJson(route, result)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DDDAD1] hover:border-[#027E90] text-[#0E1621] font-medium"
          >
            <Download className="w-3.5 h-3.5 text-[#027E90]" aria-hidden="true" />
            <span>GeoJSON</span>
          </button>
          <button
            type="button"
            onClick={() => downloadRouteGpx(route, result)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DDDAD1] hover:border-[#027E90] text-[#0E1621] font-medium"
          >
            <Compass className="w-3.5 h-3.5 text-[#027E90]" aria-hidden="true" />
            <span>GPX</span>
          </button>
          <button
            type="button"
            onClick={() => downloadRouteBrief(route, result)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DDDAD1] hover:border-[#027E90] text-[#0E1621] font-medium"
          >
            <FileText className="w-3.5 h-3.5 text-[#E9AE58]" aria-hidden="true" />
            <span>Offline Guide (.txt)</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {route.segments[0]?.segment.lastObservedAt
                ? route.segments[0].segment.lastObservedAt.slice(0, 10)
                : "Live OSM"}
            </span>
          </span>
          <button
            type="button"
            onClick={() =>
              route.segments[0] && onSelectSegment(route.segments[0].segment.segmentId)
            }
            className="underline hover:text-[#0E1621]"
          >
            Inspect
          </button>
          {!route.routeId.startsWith("city-route-") && (
            <Link
              href={`/navigate/route/${route.routeId}`}
              className="inline-flex items-center gap-1 font-medium text-[#027E90] hover:underline"
            >
              <span>Details</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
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
  const qpCity = searchParams.get("city") as CityKey | null;

  const qpOrigLabel = searchParams.get("olabel");
  const qpOrigLng = Number(searchParams.get("olng"));
  const qpOrigLat = Number(searchParams.get("olat"));
  const qpDestLabel = searchParams.get("dlabel");
  const qpDestLng = Number(searchParams.get("dlng"));
  const qpDestLat = Number(searchParams.get("dlat"));

  const hasCustomQueryCoords =
    Boolean(qpOrigLabel && qpDestLabel) &&
    Number.isFinite(qpOrigLng) &&
    Number.isFinite(qpOrigLat) &&
    Number.isFinite(qpDestLng) &&
    Number.isFinite(qpDestLat);

  const inferredCity: CityKey =
    qpCity === "mumbai" || qpCity === "bengaluru"
      ? qpCity
      : qpOrigin?.startsWith("node-")
      ? "mumbai"
      : "bengaluru";

  const initialOrigin =
    qpOrigin || (inferredCity === "bengaluru" ? "blr-majestic" : "node-main-gate");
  const initialDest =
    qpDest || (inferredCity === "bengaluru" ? "blr-church-east" : "node-infinite-east");
  const initialProfile: MobilityProfileType =
    qpProfile &&
    ["manual_wheelchair", "powered_wheelchair", "limited_mobility"].includes(
      qpProfile
    )
      ? qpProfile
      : "manual_wheelchair";

  const [city, setCity] = useState<CityKey>(inferredCity);
  const [viewScope, setViewScope] = useState<ViewScope>(
    inferredCity === "bengaluru" ? "bengaluru_all" : "mumbai_all"
  );
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [segments, setSegments] = useState<GraphSegment[]>([]);
  const [profileType, setProfileType] =
    useState<MobilityProfileType>(initialProfile);
  const [originNodeId, setOriginNodeId] = useState(initialOrigin);
  const [destinationNodeId, setDestinationNodeId] = useState(initialDest);

  const [customOrigin, setCustomOrigin] = useState<CityEndpoint | null>(
    hasCustomQueryCoords && qpOrigLabel
      ? { label: qpOrigLabel, coordinates: [qpOrigLng, qpOrigLat], city: inferredCity }
      : null
  );
  const [customDestination, setCustomDestination] = useState<CityEndpoint | null>(
    hasCustomQueryCoords && qpDestLabel
      ? { label: qpDestLabel, coordinates: [qpDestLng, qpDestLat], city: inferredCity }
      : null
  );

  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [routeResult, setRouteResult] = useState<RouteCalculationResponse | null>(
    null
  );
  const [loadingGraph, setLoadingGraph] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cityNodes = useMemo(
    () =>
      nodes.filter((n) =>
        city === "bengaluru" ? n.city === "bengaluru" : n.city !== "bengaluru"
      ),
    [nodes, city]
  );

  const citySegments = useMemo(
    () =>
      segments.filter((s) =>
        city === "bengaluru" ? s.city === "bengaluru" : s.city !== "bengaluru"
      ),
    [segments, city]
  );

  const scopePlaces = useMemo(
    () => CITYWIDE_PLACES.filter((p) => p.city === city),
    [city]
  );

  const viewportSpec = useMemo(() => {
    if (viewScope === "bengaluru_all") {
      return {
        label: METRO_BBOX.bengaluru.label.toUpperCase(),
        center: METRO_BBOX.bengaluru.center,
        zoom: METRO_BBOX.bengaluru.zoom,
      };
    }
    if (viewScope === "mumbai_all") {
      return {
        label: METRO_BBOX.mumbai.label.toUpperCase(),
        center: METRO_BBOX.mumbai.center,
        zoom: METRO_BBOX.mumbai.zoom,
      };
    }
    if (viewScope === "bengaluru_cbd") {
      return {
        label: CITY_BOUNDS.bengaluru.label.toUpperCase(),
        center: CITY_BOUNDS.bengaluru.center,
        zoom: CITY_BOUNDS.bengaluru.zoom,
      };
    }
    return {
      label: CITY_BOUNDS.mumbai.label.toUpperCase(),
      center: CITY_BOUNDS.mumbai.center,
      zoom: CITY_BOUNDS.mumbai.zoom,
    };
  }, [viewScope]);

  const calculateCityRoute = useCallback(
    async (
      prof: MobilityProfileType,
      origEp: CityEndpoint,
      destEp: CityEndpoint
    ) => {
      setCalculating(true);
      setError(null);
      try {
        const res = await fetch("/api/v1/routes/city", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origin: origEp,
            destination: destEp,
            profileType: prof,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Citywide routing failed.");
        setRouteResult(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error calculating city route.");
      } finally {
        setLoadingGraph(false);
        setCalculating(false);
      }
    },
    []
  );

  const loadGraphAndRoute = useCallback(
    async (prof: MobilityProfileType, orig: string, dest: string) => {
      setCalculating(true);
      setError(null);
      setCustomOrigin(null);
      setCustomDestination(null);
      try {
        const gRes = await fetch(`/api/v1/graph?profile=${prof}`);
        if (!gRes.ok) throw new Error("Failed to load pedestrian graph.");
        const gData = await gRes.json();
        setNodes(gData.nodes || []);
        setSegments(gData.segments || []);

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
        if (!active) return;
        setNodes(gData.nodes || []);
        setSegments(gData.segments || []);

        if (hasCustomQueryCoords && qpOrigLabel && qpDestLabel) {
          const origEp: CityEndpoint = {
            label: qpOrigLabel,
            coordinates: [qpOrigLng, qpOrigLat],
            city: inferredCity,
          };
          const destEp: CityEndpoint = {
            label: qpDestLabel,
            coordinates: [qpDestLng, qpDestLat],
            city: inferredCity,
          };
          setCity(inferredCity);
          setViewScope(inferredCity === "bengaluru" ? "bengaluru_all" : "mumbai_all");
          setCustomOrigin(origEp);
          setCustomDestination(destEp);
          const rRes = await fetch("/api/v1/routes/city", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              origin: origEp,
              destination: destEp,
              profileType: initialProfile,
            }),
          });
          const rData = await rRes.json();
          if (active) setRouteResult(rData);
        } else {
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
          setCity(inferredCity);
          setProfileType(initialProfile);
          setOriginNodeId(initialOrigin);
          setDestinationNodeId(initialDest);
          setRouteResult(rData);
        }
      } catch {
        if (active) setError("Failed to initialize pedestrian route.");
      } finally {
        if (active) setLoadingGraph(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    initialOrigin,
    initialDest,
    initialProfile,
    inferredCity,
    hasCustomQueryCoords,
    qpOrigLabel,
    qpOrigLng,
    qpOrigLat,
    qpDestLabel,
    qpDestLng,
    qpDestLat,
  ]);

  useEffect(() => {
    const applyAction = (act: CopilotAction) => {
      if (act.type === "DOWNLOAD_ROUTE" && routeResult) {
        const targetRoute =
          routeResult.recommendedRoute ?? routeResult.alternativeRoutes[0];
        if (!targetRoute) return;
        if (act.format === "guide") {
          downloadRouteBrief(targetRoute, routeResult);
        } else if (act.format === "gpx") {
          downloadRouteGpx(targetRoute, routeResult);
        } else {
          downloadRouteGeoJson(targetRoute, routeResult);
        }
        return;
      }
      if (act.type === "SET_CITY_ROUTE") {
        const targetCity = act.city;
        setCity(targetCity);
        setViewScope(targetCity === "bengaluru" ? "bengaluru_all" : "mumbai_all");
        const nextProf = act.profileType ?? profileType;
        setProfileType(nextProf);
        setCustomOrigin(act.origin);
        setCustomDestination(act.destination);
        void calculateCityRoute(nextProf, act.origin, act.destination);
        return;
      }
      if (act.type !== "SET_ROUTE") return;
      const nextProf = act.profileType ?? profileType;
      const nextOrig = act.originNodeId ?? originNodeId;
      const nextDest = act.destinationNodeId ?? destinationNodeId;
      if (nextOrig === nextDest) return;
      if (nextOrig.startsWith("blr-")) {
        setCity("bengaluru");
        setViewScope("bengaluru_cbd");
      } else if (nextOrig.startsWith("node-")) {
        setCity("mumbai");
        setViewScope("mumbai_powai");
      }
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
  }, [
    profileType,
    originNodeId,
    destinationNodeId,
    loadGraphAndRoute,
    calculateCityRoute,
    routeResult,
  ]);

  function resolveCurrentEndpoint(kind: "origin" | "dest"): CityEndpoint {
    if (kind === "origin" && customOrigin) return customOrigin;
    if (kind === "dest" && customDestination) return customDestination;
    const nodeId = kind === "origin" ? originNodeId : destinationNodeId;
    const node = nodes.find((n) => n.nodeId === nodeId);
    if (node) {
      return {
        label: node.label,
        coordinates: node.coordinates,
        city: node.city === "bengaluru" ? "bengaluru" : "mumbai",
        nodeId: node.nodeId,
      };
    }
    const fallback = CITYWIDE_PLACES.find((p) => p.city === city) || CITYWIDE_PLACES[0];
    return {
      label: fallback.name,
      coordinates: fallback.coordinates,
      city: fallback.city,
      nodeId: fallback.linkedGraphNodeId,
    };
  }

  function handleSelectPlace(kind: "origin" | "dest", place: CityPlace) {
    const ep: CityEndpoint = {
      label: place.name,
      coordinates: place.coordinates,
      city: place.city,
      nodeId: place.linkedGraphNodeId,
    };
    if (place.city !== city) {
      setCity(place.city);
      setViewScope(place.city === "bengaluru" ? "bengaluru_all" : "mumbai_all");
    }
    const otherEp = resolveCurrentEndpoint(kind === "origin" ? "dest" : "origin");
    if (kind === "origin") {
      setCustomOrigin(ep);
      if (place.linkedGraphNodeId) setOriginNodeId(place.linkedGraphNodeId);
      if (!customDestination) setCustomDestination(otherEp);
      void calculateCityRoute(profileType, ep, otherEp);
    } else {
      setCustomDestination(ep);
      if (place.linkedGraphNodeId) setDestinationNodeId(place.linkedGraphNodeId);
      if (!customOrigin) setCustomOrigin(otherEp);
      void calculateCityRoute(profileType, otherEp, ep);
    }
  }

  function handleUseMyGps() {
    if (!navigator.geolocation) {
      setError("Browser geolocation is unavailable.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [
          Number(pos.coords.longitude.toFixed(6)),
          Number(pos.coords.latitude.toFixed(6)),
        ];
        const gpsEp: CityEndpoint = {
          label: `My Live Location (${coords[1].toFixed(4)}, ${coords[0].toFixed(4)})`,
          coordinates: coords,
          city: coords[0] > 75 ? "bengaluru" : "mumbai",
        };
        const destEp = resolveCurrentEndpoint("dest");
        setCustomOrigin(gpsEp);
        if (!customDestination) setCustomDestination(destEp);
        void calculateCityRoute(profileType, gpsEp, destEp);
      },
      () => {
        setError("Location permission denied or unavailable. Type any place name above instead.");
      },
      { timeout: 6000 }
    );
  }

  function handleSwapOriginDest() {
    const oEp = resolveCurrentEndpoint("origin");
    const dEp = resolveCurrentEndpoint("dest");
    setCustomOrigin(dEp);
    setCustomDestination(oEp);
    if (dEp.nodeId) setOriginNodeId(dEp.nodeId);
    if (oEp.nodeId) setDestinationNodeId(oEp.nodeId);
    void calculateCityRoute(profileType, dEp, oEp);
  }

  function switchCity(nextCity: CityKey, scope?: ViewScope) {
    setCity(nextCity);
    setViewScope(
      scope ?? (nextCity === "bengaluru" ? "bengaluru_all" : "mumbai_all")
    );
    setSelectedSegmentId(null);
    const defaultOrig = nextCity === "bengaluru" ? "blr-majestic" : "node-main-gate";
    const defaultDest =
      nextCity === "bengaluru" ? "blr-church-east" : "node-infinite-east";
    setOriginNodeId(defaultOrig);
    setDestinationNodeId(defaultDest);
    void loadGraphAndRoute(profileType, defaultOrig, defaultDest);
  }

  function handleDownloadCityGraph() {
    const fc = {
      type: "FeatureCollection",
      city,
      features: citySegments.map((seg) => ({
        type: "Feature",
        geometry: seg.geometry,
        properties: {
          segmentId: seg.segmentId,
          name: seg.name,
          verificationStatus: seg.verificationStatus,
          lengthMeters: seg.segmentLength,
          measuredWidth: seg.measuredWidth,
          measuredIncline: seg.measuredIncline,
          surface: seg.surface,
        },
      })),
    };
    triggerBlobDownload(
      `path-${city}-accessibility-graph.geojson`,
      JSON.stringify(fc, null, 2),
      "application/geo+json"
    );
  }

  function buildReportHref(seg: GraphSegment): string {
    if (!seg.segmentId.startsWith("city-seg-")) {
      return `/report?segmentId=${encodeURIComponent(seg.segmentId)}`;
    }
    const coord = seg.geometry.coordinates[0];
    const params = new URLSearchParams({
      segmentId: seg.segmentId,
      segName: seg.name,
      city: seg.city === "bengaluru" ? "bengaluru" : "mumbai",
    });
    if (coord) {
      params.set("lng", String(coord[0]));
      params.set("lat", String(coord[1]));
    }
    return `/report?${params.toString()}`;
  }

  const originDisplayText =
    customOrigin?.label ??
    nodes.find((n) => n.nodeId === originNodeId)?.label ??
    "";
  const destDisplayText =
    customDestination?.label ??
    nodes.find((n) => n.nodeId === destinationNodeId)?.label ??
    "";

  const selectedSegment =
    segments.find((s) => s.segmentId === selectedSegmentId) ??
    routeResult?.recommendedRoute?.segments.find(
      (s) => s.segment.segmentId === selectedSegmentId
    )?.segment ??
    null;

  const activeRoute =
    routeResult?.recommendedRoute ?? routeResult?.alternativeRoutes[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Page Header + Downloads */}
        <div className="grid lg:grid-cols-12 gap-8 items-end border-b border-[#DDDAD1] pb-8">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-3">
              <PathLogo size={20} variant="dark" markOnly />
              <span className="label-caps text-[#027E90]">PATH NAVIGATE</span>
              <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
              <span className="label-caps text-[#5A626A]">
                FULL BENGALURU & MUMBAI STREET ROUTING
              </span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
              Search & route across all of Bengaluru and Mumbai.
            </h1>
            <p className="text-[15px] text-[#5A626A] max-w-2xl">
              Search any neighbourhood, metro station, hospital, or street across{" "}
              <strong>entire Bengaluru</strong> and{" "}
              <strong>entire Mumbai</strong> via live OpenStreetMap geometry
              layered with PATH physical stair/ramp audits and offline exports.
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-2.5">
            <button
              type="button"
              onClick={handleDownloadCityGraph}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#DDDAD1] bg-white hover:border-[#027E90] text-xs font-medium uppercase tracking-[0.1em]"
            >
              <Download className="w-3.5 h-3.5 text-[#027E90]" aria-hidden="true" />
              <span>Export {city} GeoJSON</span>
            </button>
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#DDDAD1] bg-white hover:border-[#0E1621] text-xs font-medium uppercase tracking-[0.1em]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thresholds</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                if (customOrigin || customDestination) {
                  void calculateCityRoute(
                    profileType,
                    resolveCurrentEndpoint("origin"),
                    resolveCurrentEndpoint("dest")
                  );
                } else {
                  void loadGraphAndRoute(profileType, originNodeId, destinationNodeId);
                }
              }}
              disabled={calculating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E1621] text-white hover:bg-[#027E90] text-xs font-medium uppercase tracking-[0.12em] transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${calculating ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{calculating ? "Evaluating..." : "Recalculate"}</span>
            </button>
          </div>
        </div>

        {/* City & Metro Viewport Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="label-caps text-[#5A626A] mr-1">MAP EXTENT:</span>
          <button
            type="button"
            onClick={() => switchCity("bengaluru", "bengaluru_all")}
            className={`px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] border transition-colors ${
              viewScope === "bengaluru_all"
                ? "bg-[#0E1621] text-white border-[#0E1621]"
                : "bg-white text-[#5A626A] border-[#DDDAD1] hover:border-[#027E90]"
            }`}
          >
            All Bengaluru (Full City)
          </button>
          <button
            type="button"
            onClick={() => switchCity("bengaluru", "bengaluru_cbd")}
            className={`px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] border transition-colors ${
              viewScope === "bengaluru_cbd"
                ? "bg-[#027E90] text-white border-[#027E90]"
                : "bg-white text-[#5A626A] border-[#DDDAD1] hover:border-[#027E90]"
            }`}
          >
            Bengaluru CBD Audit
          </button>
          <button
            type="button"
            onClick={() => switchCity("mumbai", "mumbai_all")}
            className={`px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] border transition-colors ${
              viewScope === "mumbai_all"
                ? "bg-[#0E1621] text-white border-[#0E1621]"
                : "bg-white text-[#5A626A] border-[#DDDAD1] hover:border-[#027E90]"
            }`}
          >
            All Mumbai (Full MMR)
          </button>
          <button
            type="button"
            onClick={() => switchCity("mumbai", "mumbai_powai")}
            className={`px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] border transition-colors ${
              viewScope === "mumbai_powai"
                ? "bg-[#027E90] text-white border-[#027E90]"
                : "bg-white text-[#5A626A] border-[#DDDAD1] hover:border-[#027E90]"
            }`}
          >
            Mumbai Powai IITB Audit
          </button>
        </div>

        {/* Route Planner Form + Full Interactive Map */}
        <section
          aria-label="Route configuration"
          className="grid lg:grid-cols-12 gap-8"
        >
          <div className="lg:col-span-4 space-y-5 bg-white border border-[#DDDAD1] p-6">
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
                  if (customOrigin || customDestination) {
                    void calculateCityRoute(
                      next,
                      resolveCurrentEndpoint("origin"),
                      resolveCurrentEndpoint("dest")
                    );
                  } else {
                    void loadGraphAndRoute(next, originNodeId, destinationNodeId);
                  }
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

            <PlaceSearchInput
              id="city-origin-search"
              label="2. Starting Location (Citywide Search)"
              city={city}
              valueText={originDisplayText}
              onSelectPlace={(pl) => handleSelectPlace("origin", pl)}
              onUseGps={handleUseMyGps}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSwapOriginDest}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#DDDAD1] text-[10px] font-medium uppercase tracking-[0.1em] hover:border-[#0E1621]"
              >
                <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                <span>Swap Start / Dest</span>
              </button>
            </div>

            <PlaceSearchInput
              id="city-dest-search"
              label="3. Destination (Any Hub or Street)"
              city={city}
              valueText={destDisplayText}
              onSelectPlace={(pl) => handleSelectPlace("dest", pl)}
            />

            {/* Direct Audited Junction Dropdowns for Offline/Quick Selection */}
            <details className="text-xs text-[#5A626A] pt-1">
              <summary className="cursor-pointer hover:text-[#0E1621] font-medium uppercase tracking-[0.08em] text-[10px]">
                Or pick audited pilot junction directly
              </summary>
              <div className="grid grid-cols-1 gap-2 mt-2">
                <select
                  aria-label="Audited Starting Junction"
                  value={originNodeId}
                  onChange={(e) => {
                    setOriginNodeId(e.target.value);
                    void loadGraphAndRoute(profileType, e.target.value, destinationNodeId);
                  }}
                  className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-2.5 py-2 text-xs text-[#0E1621]"
                >
                  {cityNodes.map((n) => (
                    <option key={n.nodeId} value={n.nodeId}>
                      Start: {n.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Audited Destination Junction"
                  value={destinationNodeId}
                  onChange={(e) => {
                    setDestinationNodeId(e.target.value);
                    void loadGraphAndRoute(profileType, originNodeId, e.target.value);
                  }}
                  className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-2.5 py-2 text-xs text-[#0E1621]"
                >
                  {cityNodes.map((n) => (
                    <option key={n.nodeId} value={n.nodeId}>
                      Dest: {n.label}
                    </option>
                  ))}
                </select>
              </div>
            </details>

            <button
              type="button"
              onClick={() => {
                if (customOrigin || customDestination) {
                  void calculateCityRoute(
                    profileType,
                    resolveCurrentEndpoint("origin"),
                    resolveCurrentEndpoint("dest")
                  );
                } else {
                  void loadGraphAndRoute(profileType, originNodeId, destinationNodeId);
                }
              }}
              disabled={calculating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#027E90] text-white py-3 px-5 label-caps hover:bg-[#0E1621] transition-colors disabled:opacity-50"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              <span>Calculate Accessible Route</span>
            </button>

            <div className="pt-4 border-t border-[#DDDAD1] space-y-2.5">
              <p className="label-caps text-[11px] text-[#5A626A]">
                {city === "bengaluru" ? "BENGALURU ROUTES" : "MUMBAI ROUTES"}
              </p>
              {PRESET_SCENARIOS.filter((p) => p.city === city).map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => {
                    setProfileType(preset.profile);
                    if (preset.customOrig && preset.customDest) {
                      setViewScope(
                        preset.city === "bengaluru" ? "bengaluru_all" : "mumbai_all"
                      );
                      setCustomOrigin(preset.customOrig);
                      setCustomDestination(preset.customDest);
                      void calculateCityRoute(
                        preset.profile,
                        preset.customOrig,
                        preset.customDest
                      );
                    } else {
                      setViewScope(
                        preset.city === "bengaluru" ? "bengaluru_cbd" : "mumbai_powai"
                      );
                      setOriginNodeId(preset.origin);
                      setDestinationNodeId(preset.dest);
                      void loadGraphAndRoute(
                        preset.profile,
                        preset.origin,
                        preset.dest
                      );
                    }
                  }}
                  className="w-full text-left p-3 border border-[#DDDAD1] hover:border-[#027E90] bg-[#F6F5F1]/60 transition-colors space-y-0.5"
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
              <div className="h-[540px] border border-[#DDDAD1] bg-[#ECEAE3] flex items-center justify-center text-sm text-[#5A626A]">
                Loading Full Citywide Accessibility Map...
              </div>
            ) : (
              <PilotMap
                nodes={cityNodes}
                segments={citySegments}
                cityPlaces={scopePlaces}
                cityLabel={viewportSpec.label}
                mapCenter={viewportSpec.center}
                mapZoom={viewportSpec.zoom}
                originNodeId={originNodeId}
                destinationNodeId={destinationNodeId}
                customOrigin={customOrigin}
                customDestination={customDestination}
                recommendedRoute={routeResult?.recommendedRoute}
                alternativeRoute={routeResult?.alternativeRoutes[0]}
                disqualifiedRoute={routeResult?.disqualifiedShorterRoutes[0]}
                selectedSegmentId={selectedSegmentId}
                onSelectSegment={setSelectedSegmentId}
                onPickOriginNode={(nid) => {
                  if (nid !== destinationNodeId) {
                    setOriginNodeId(nid);
                    void loadGraphAndRoute(profileType, nid, destinationNodeId);
                  }
                }}
                onPickDestinationNode={(nid) => {
                  if (nid !== originNodeId) {
                    setDestinationNodeId(nid);
                    void loadGraphAndRoute(profileType, originNodeId, nid);
                  }
                }}
                onPickCustomCoords={(mode, coords, matchedPlace) => {
                  const ep: CityEndpoint = {
                    label:
                      matchedPlace?.name ??
                      `Map Pin (${coords[1].toFixed(4)}, ${coords[0].toFixed(4)})`,
                    coordinates: coords,
                    city,
                    nodeId: matchedPlace?.linkedGraphNodeId,
                  };
                  const other = resolveCurrentEndpoint(
                    mode === "origin" ? "dest" : "origin"
                  );
                  if (mode === "origin") {
                    setCustomOrigin(ep);
                    if (!customDestination) setCustomDestination(other);
                    void calculateCityRoute(profileType, ep, other);
                  } else {
                    setCustomDestination(ep);
                    if (!customOrigin) setCustomOrigin(other);
                    void calculateCityRoute(profileType, other, ep);
                  }
                }}
              />
            )}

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
                    {!selectedSegment.segmentId.startsWith("city-seg-") && (
                      <Link
                        href={`/navigate/segment/${selectedSegment.segmentId}`}
                        className="px-4 py-2 border border-[#DDDAD1] text-xs font-medium uppercase tracking-[0.1em] hover:border-[#0E1621]"
                      >
                        Inspect & Add Photos
                      </Link>
                    )}
                    <Link
                      href={buildReportHref(selectedSegment)}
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

        {/* Visual Street Reference Gallery for Active City */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-light tracking-tight">
              {city === "bengaluru"
                ? "Bengaluru Corridor Photography"
                : "Mumbai Powai Corridor Photography"}
            </h2>
            <Link
              href="/evidence"
              className="label-caps text-[#027E90] hover:underline"
            >
              Open Full Street Evidence Gallery →
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {CORRIDOR_GALLERY[city].map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className="group bg-white border border-[#DDDAD1] overflow-hidden"
              >
                <div className="h-48 overflow-hidden bg-[#ECEAE3]">
                  <img
                    src={card.image}
                    alt={card.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-sm font-medium text-[#0E1621]">
                    {card.title}
                  </p>
                  <p className="text-xs text-[#5A626A]">{card.subtitle}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Route Results & Continuity Explainability */}
        {routeResult && (
          <section aria-label="Route evaluation results" className="space-y-6">
            <div
              role="status"
              className={`border p-6 space-y-3 ${
                routeResult.status === "NO_VERIFIED_ROUTE"
                  ? "border-[#B45309] bg-[#B45309]/10"
                  : "border-[#027E90] bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {routeResult.status === "NO_VERIFIED_ROUTE" ? (
                    <AlertTriangle
                      className="w-5 h-5 text-[#92400E]"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2
                      className="w-5 h-5 text-[#027E90]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="label-caps text-[#0E1621]">
                    {routeResult.status === "NO_VERIFIED_ROUTE"
                      ? "INCLUDES UNVERIFIED OSM STREET SECTIONS"
                      : "VERIFIED STEP-FREE ROUTE AVAILABLE"}
                  </span>
                </div>

                {activeRoute && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => downloadRouteGeoJson(activeRoute, routeResult)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0E1621] text-white text-[11px] uppercase tracking-[0.1em] hover:bg-[#027E90]"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download GeoJSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadRouteGpx(activeRoute, routeResult)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0E1621] text-[11px] uppercase tracking-[0.1em] hover:bg-[#ECEAE3]"
                    >
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download GPX</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadRouteBrief(activeRoute, routeResult)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0E1621] text-[11px] uppercase tracking-[0.1em] hover:bg-[#ECEAE3]"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download Offline Guide</span>
                    </button>
                  </div>
                )}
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
                  result={routeResult}
                  isPrimary
                  onSelectSegment={setSelectedSegmentId}
                />
              )}

              {routeResult.alternativeRoutes.map((alt) => (
                <RouteComparisonCard
                  key={alt.routeId}
                  route={alt}
                  result={routeResult}
                  isPrimary={false}
                  onSelectSegment={setSelectedSegmentId}
                />
              ))}

              {routeResult.disqualifiedShorterRoutes.map((disq) => (
                <RouteComparisonCard
                  key={disq.routeId}
                  route={disq}
                  result={routeResult}
                  isPrimary={false}
                  onSelectSegment={setSelectedSegmentId}
                />
              ))}
            </div>

            {activeRoute && (
              <div className="bg-white border border-[#DDDAD1] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-light tracking-tight">
                    Turn-by-Turn Street & Continuity Ledger
                  </h2>
                  <span className="label-caps text-[#5A626A]">
                    CLICK ANY SEGMENT TO INSPECT OR REPORT
                  </span>
                </div>
                <ol className="divide-y divide-[#DDDAD1]">
                  {activeRoute.segments.map(({ segment, evaluation }, idx) => (
                    <li
                      key={segment.segmentId}
                      className="py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="label-caps text-[#5A626A]">
                            {String(idx + 1).padStart(2, "0")}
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
                        {!segment.segmentId.startsWith("city-seg-") && (
                          <Link
                            href={`/navigate/segment/${segment.segmentId}`}
                            className="text-xs font-medium uppercase tracking-[0.1em] text-[#027E90] hover:underline"
                          >
                            Evidence & Photos
                          </Link>
                        )}
                        <Link
                          href={buildReportHref(segment)}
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
