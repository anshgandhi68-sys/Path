"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { PilotMap } from "@/components/PilotMap";
import { SegmentStatusBadge } from "@/components/StatusBadge";
import { CITY_BOUNDS } from "@/lib/geospatial/pilot-graph";
import { CITYWIDE_PLACES, METRO_BBOX } from "@/lib/geospatial/city-places";
import type { GraphNode, GraphSegment } from "@/lib/types/raahi";

type CityScope = "bengaluru_all" | "bengaluru_cbd" | "mumbai_all" | "mumbai_powai";

export function CityMapClient({
  nodes,
  segments,
}: {
  nodes: GraphNode[];
  segments: GraphSegment[];
}) {
  const [scope, setScope] = useState<CityScope>("bengaluru_cbd");
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);

  const activeCity: "bengaluru" | "mumbai" = scope.startsWith("bengaluru")
    ? "bengaluru"
    : "mumbai";

  const scopedNodes = useMemo(
    () =>
      nodes.filter((n) =>
        activeCity === "bengaluru" ? n.city === "bengaluru" : n.city !== "bengaluru"
      ),
    [nodes, activeCity]
  );

  const scopedSegments = useMemo(
    () =>
      segments.filter((s) =>
        activeCity === "bengaluru" ? s.city === "bengaluru" : s.city !== "bengaluru"
      ),
    [segments, activeCity]
  );

  const scopedPlaces = useMemo(
    () => CITYWIDE_PLACES.filter((p) => p.city === activeCity),
    [activeCity]
  );

  const viewport = useMemo(() => {
    if (scope === "bengaluru_all") {
      return {
        label: METRO_BBOX.bengaluru.label.toUpperCase(),
        center: METRO_BBOX.bengaluru.center,
        zoom: METRO_BBOX.bengaluru.zoom,
      };
    }
    if (scope === "mumbai_all") {
      return {
        label: METRO_BBOX.mumbai.label.toUpperCase(),
        center: METRO_BBOX.mumbai.center,
        zoom: METRO_BBOX.mumbai.zoom,
      };
    }
    if (scope === "bengaluru_cbd") {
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
  }, [scope]);

  const selectedSegment = segments.find((s) => s.segmentId === selectedSegmentId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "bengaluru_cbd", label: "Bengaluru CBD Audit" },
              { key: "bengaluru_all", label: "All Bengaluru Metro" },
              { key: "mumbai_powai", label: "Mumbai Powai IITB Audit" },
              { key: "mumbai_all", label: "All Mumbai (MMR)" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setScope(item.key);
                setSelectedSegmentId(null);
              }}
              className={`px-3.5 py-2 text-xs font-medium uppercase tracking-[0.1em] border transition-colors ${
                scope === item.key
                  ? "bg-[#0E1621] text-white border-[#0E1621]"
                  : "bg-white text-[#5A626A] border-[#DDDAD1] hover:border-[#027E90]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#5A626A]">
          Showing {scopedSegments.length} audited corridors · {scopedPlaces.length} citywide hubs
        </span>
      </div>

      <PilotMap
        nodes={scopedNodes}
        segments={scopedSegments}
        cityPlaces={scopedPlaces}
        cityLabel={viewport.label}
        mapCenter={viewport.center}
        mapZoom={viewport.zoom}
        selectedSegmentId={selectedSegmentId}
        onSelectSegment={setSelectedSegmentId}
        heightClass="h-[580px]"
      />

      {selectedSegment && (
        <div className="bg-white border border-[#0E1621] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-medium text-[#0E1621]">
                {selectedSegment.name}
              </h2>
              <SegmentStatusBadge status={selectedSegment.verificationStatus} />
            </div>
            <p className="text-xs text-[#5A626A]">
              {selectedSegment.segmentLength}m · Width:{" "}
              {selectedSegment.measuredWidth !== null
                ? `${selectedSegment.measuredWidth}m`
                : "UNKNOWN"}{" "}
              · Incline:{" "}
              {selectedSegment.measuredIncline !== null
                ? `${selectedSegment.measuredIncline}%`
                : "UNKNOWN"}{" "}
              · Confidence: {Math.round(selectedSegment.evidenceConfidence * 100)}%
            </p>
          </div>
          <Link
            href={`/city/segments/${selectedSegment.segmentId}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0E1621] text-white label-caps text-[11px] hover:bg-[#0D7377]"
          >
            <span>Inspect & Moderate Segment</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
