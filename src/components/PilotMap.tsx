"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import {
  Crosshair,
  Layers,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
  TableProperties,
} from "lucide-react";
import type { CopilotAction } from "@/app/api/v1/assistant/route";
import type {
  EvaluatedRoute,
  GraphNode,
  GraphSegment,
  SegmentVerificationStatus,
} from "@/lib/types/raahi";
import { findNearestNode, graphToFeatureCollection } from "@/lib/geospatial/geo";
import { PILOT_AREA_BOUNDS } from "@/lib/geospatial/pilot-graph";
import { SegmentStatusBadge } from "@/components/StatusBadge";

interface PilotMapProps {
  nodes: GraphNode[];
  segments: GraphSegment[];
  cityLabel?: string;
  mapCenter?: [number, number];
  mapZoom?: number;
  originNodeId?: string;
  destinationNodeId?: string;
  recommendedRoute?: EvaluatedRoute | null;
  alternativeRoute?: EvaluatedRoute | null;
  disqualifiedRoute?: EvaluatedRoute | null;
  selectedSegmentId?: string | null;
  onSelectSegment?: (segmentId: string) => void;
  onPickOriginNode?: (nodeId: string) => void;
  onPickDestinationNode?: (nodeId: string) => void;
  heightClass?: string;
}

function getBaseStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    name: "PATH Architectural Street Basemap",
    sources: {
      "esri-streets": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "Tiles © Esri & OpenStreetMap contributors",
      },
    },
    layers: [
      {
        id: "bg-fallback",
        type: "background",
        paint: { "background-color": "#ECEAE3" },
      },
      {
        id: "street-tiles",
        type: "raster",
        source: "esri-streets",
        paint: {
          "raster-opacity": 0.92,
          "raster-saturation": -0.35,
          "raster-contrast": 0.05,
        },
      },
    ],
  };
}

const LEGEND_ITEMS: Array<{
  status: SegmentVerificationStatus;
  color: string;
  dashed: boolean;
}> = [
  { status: "VERIFIED_ACCESSIBLE", color: "#0D7377", dashed: false },
  { status: "VERIFIED_BARRIER", color: "#B91C1C", dashed: false },
  { status: "TEMPORARILY_BLOCKED", color: "#B45309", dashed: true },
  { status: "REPORTED_UNVERIFIED", color: "#1D4ED8", dashed: true },
  { status: "STALE", color: "#6D28D9", dashed: true },
  { status: "UNKNOWN", color: "#64748B", dashed: true },
];

export function PilotMap({
  nodes,
  segments,
  cityLabel = "MUMBAI POWAI · BENGALURU CBD",
  mapCenter,
  mapZoom,
  originNodeId,
  destinationNodeId,
  recommendedRoute,
  alternativeRoute,
  disqualifiedRoute,
  selectedSegmentId,
  onSelectSegment,
  onPickOriginNode,
  onPickDestinationNode,
  heightClass = "h-[500px] lg:h-[580px]",
}: PilotMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const [viewMode, setViewMode] = useState<"map" | "table">("map");
  const [showUnknown, setShowUnknown] = useState(true);
  const [showBarriers, setShowBarriers] = useState(true);
  const [pinMode, setPinMode] = useState<"inspect" | "origin" | "destination">(
    "inspect"
  );
  const [hoveredSegment, setHoveredSegment] = useState<GraphSegment | null>(
    null
  );

  // Keep latest callbacks in refs so persistent map listeners always invoke fresh state
  const latestRef = useRef({
    nodes,
    segments,
    pinMode,
    onSelectSegment,
    onPickOriginNode,
    onPickDestinationNode,
  });
  useEffect(() => {
    latestRef.current = {
      nodes,
      segments,
      pinMode,
      onSelectSegment,
      onPickOriginNode,
      onPickDestinationNode,
    };
  });

  useEffect(() => {
    const applyAction = (act: CopilotAction) => {
      if (act.type === "MAP_MODE") {
        setViewMode(act.mode);
      } else if (act.type === "TOGGLE_LAYER") {
        if (act.layer === "barriers") {
          setShowBarriers((v) => (act.visible !== undefined ? act.visible : !v));
        } else {
          setShowUnknown((v) => (act.visible !== undefined ? act.visible : !v));
        }
      }
    };
    try {
      const pending = sessionStorage.getItem("path:pending-action");
      if (pending) {
        const parsed = JSON.parse(pending) as CopilotAction;
        if (parsed.type === "MAP_MODE" || parsed.type === "TOGGLE_LAYER") {
          sessionStorage.removeItem("path:pending-action");
          setTimeout(() => applyAction(parsed), 0);
        }
      }
    } catch {
      // Ignore storage errors
    }
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<CopilotAction>).detail;
      if (detail) applyAction(detail);
    };
    window.addEventListener("path:copilot-action", handler);
    return () => window.removeEventListener("path:copilot-action", handler);
  }, []);

  const visibleSegments = useMemo(
    () =>
      segments.filter((s) => {
        if (!showUnknown && s.verificationStatus === "UNKNOWN") return false;
        if (
          !showBarriers &&
          (s.verificationStatus === "VERIFIED_BARRIER" ||
            s.verificationStatus === "TEMPORARILY_BLOCKED")
        ) {
          return false;
        }
        return true;
      }),
    [segments, showUnknown, showBarriers]
  );

  // 1. Initialize persistent MapLibre GL JS instance once per map view mount
  useEffect(() => {
    if (viewMode !== "map" || !containerRef.current) return;

    const tileStyle = process.env.NEXT_PUBLIC_TILE_STYLE_URL;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: tileStyle || getBaseStyle(),
      center: PILOT_AREA_BOUNDS.center,
      zoom: 15.8,
      attributionControl: false,
    });
    mapRef.current = map;

    map.on("load", () => {
      map.resize();

      const emptyFc: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: [],
      };

      map.addSource("path-graph", { type: "geojson", data: emptyFc });
      map.addSource("disqualified-route", { type: "geojson", data: emptyFc });
      map.addSource("alternative-route", { type: "geojson", data: emptyFc });
      map.addSource("recommended-route", { type: "geojson", data: emptyFc });

      // White halo behind pedestrian corridors for crisp readability over city street tiles
      map.addLayer({
        id: "segments-halo",
        type: "line",
        source: "path-graph",
        filter: ["==", ["get", "featureKind"], "segment"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": 8,
          "line-color": "#FFFFFF",
          "line-opacity": 0.8,
        },
      });

      map.addLayer({
        id: "segments-solid",
        type: "line",
        source: "path-graph",
        filter: [
          "all",
          ["==", ["get", "featureKind"], "segment"],
          [
            "any",
            ["==", ["get", "verificationStatus"], "VERIFIED_ACCESSIBLE"],
            ["==", ["get", "verificationStatus"], "VERIFIED_BARRIER"],
          ],
        ],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": 4.5,
          "line-color": [
            "match",
            ["get", "verificationStatus"],
            "VERIFIED_ACCESSIBLE",
            "#0D7377",
            "VERIFIED_BARRIER",
            "#B91C1C",
            "#64748B",
          ],
          "line-opacity": 0.9,
        },
      });

      map.addLayer({
        id: "segments-dashed",
        type: "line",
        source: "path-graph",
        filter: [
          "all",
          ["==", ["get", "featureKind"], "segment"],
          ["!=", ["get", "verificationStatus"], "VERIFIED_ACCESSIBLE"],
          ["!=", ["get", "verificationStatus"], "VERIFIED_BARRIER"],
        ],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": 4,
          "line-dasharray": [2, 2],
          "line-color": [
            "match",
            ["get", "verificationStatus"],
            "TEMPORARILY_BLOCKED",
            "#B45309",
            "REPORTED_UNVERIFIED",
            "#1D4ED8",
            "STALE",
            "#6D28D9",
            "#64748B",
          ],
          "line-opacity": 0.9,
        },
      });

      map.addLayer({
        id: "disqualified-route-line",
        type: "line",
        source: "disqualified-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#B91C1C",
          "line-width": 5,
          "line-dasharray": [1.5, 1.5],
          "line-opacity": 0.95,
        },
      });

      map.addLayer({
        id: "alternative-route-line",
        type: "line",
        source: "alternative-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#1D4ED8",
          "line-width": 5.5,
          "line-dasharray": [3, 1.5],
          "line-opacity": 0.88,
        },
      });

      map.addLayer({
        id: "recommended-route-casing",
        type: "line",
        source: "recommended-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#0E1621",
          "line-width": 12,
          "line-opacity": 0.25,
        },
      });

      map.addLayer({
        id: "recommended-route-line",
        type: "line",
        source: "recommended-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#0D7377",
          "line-width": 7,
          "line-opacity": 1,
        },
      });

      map.addLayer({
        id: "graph-nodes",
        type: "circle",
        source: "path-graph",
        filter: ["==", ["get", "featureKind"], "node"],
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "isEssentialDestination"], true],
            7,
            4.5,
          ],
          "circle-color": [
            "case",
            ["==", ["get", "isEssentialDestination"], true],
            "#FFFFFF",
            "#5A626A",
          ],
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#0E1621",
        },
      });

      const handleSegClick = (e: maplibregl.MapLayerMouseEvent) => {
        if (latestRef.current.pinMode !== "inspect") return;
        const segId = e.features?.[0]?.properties?.segmentId;
        if (segId && latestRef.current.onSelectSegment) {
          latestRef.current.onSelectSegment(String(segId));
        }
      };

      const handleNodeClick = (e: maplibregl.MapLayerMouseEvent) => {
        const nodeId = e.features?.[0]?.properties?.nodeId;
        if (!nodeId) return;
        if (
          latestRef.current.pinMode === "origin" &&
          latestRef.current.onPickOriginNode
        ) {
          latestRef.current.onPickOriginNode(String(nodeId));
          setPinMode("inspect");
        } else if (
          latestRef.current.pinMode === "destination" &&
          latestRef.current.onPickDestinationNode
        ) {
          latestRef.current.onPickDestinationNode(String(nodeId));
          setPinMode("inspect");
        }
      };

      const handleMapClick = (e: maplibregl.MapMouseEvent) => {
        if (latestRef.current.pinMode === "inspect") return;
        const nearest = findNearestNode(
          [e.lngLat.lng, e.lngLat.lat],
          latestRef.current.nodes
        );
        if (!nearest) return;
        if (
          latestRef.current.pinMode === "origin" &&
          latestRef.current.onPickOriginNode
        ) {
          latestRef.current.onPickOriginNode(nearest.node.nodeId);
          setPinMode("inspect");
        } else if (
          latestRef.current.pinMode === "destination" &&
          latestRef.current.onPickDestinationNode
        ) {
          latestRef.current.onPickDestinationNode(nearest.node.nodeId);
          setPinMode("inspect");
        }
      };

      const handleSegHover = (e: maplibregl.MapLayerMouseEvent) => {
        map.getCanvas().style.cursor = "pointer";
        const segId = e.features?.[0]?.properties?.segmentId;
        const found =
          latestRef.current.segments.find((s) => s.segmentId === segId) || null;
        setHoveredSegment(found);
      };

      const handleSegLeave = () => {
        map.getCanvas().style.cursor =
          latestRef.current.pinMode === "inspect" ? "" : "crosshair";
        setHoveredSegment(null);
      };

      for (const layerId of ["segments-solid", "segments-dashed", "segments-halo"]) {
        map.on("click", layerId, handleSegClick);
        map.on("mousemove", layerId, handleSegHover);
        map.on("mouseleave", layerId, handleSegLeave);
      }
      map.on("click", "graph-nodes", handleNodeClick);
      map.on("click", handleMapClick);

      setMapReady(true);
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, [viewMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !mapCenter) return;
    map.flyTo({
      center: mapCenter,
      zoom: mapZoom ?? 13.8,
      duration: 600,
    });
  }, [mapReady, mapCenter, mapZoom]);

  // 2. Sync live graph data, route overlays, and landmark markers without rebuilding map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    map.getCanvas().style.cursor = pinMode === "inspect" ? "" : "crosshair";

    const graphSrc = map.getSource("path-graph") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (graphSrc) {
      graphSrc.setData(graphToFeatureCollection(nodes, visibleSegments));
    }

    const emptyFc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [],
    };

    const disqSrc = map.getSource("disqualified-route") as
      | maplibregl.GeoJSONSource
      | undefined;
    disqSrc?.setData(
      disqualifiedRoute
        ? { type: "Feature", properties: {}, geometry: disqualifiedRoute.geometry }
        : emptyFc
    );

    const altSrc = map.getSource("alternative-route") as
      | maplibregl.GeoJSONSource
      | undefined;
    altSrc?.setData(
      alternativeRoute
        ? { type: "Feature", properties: {}, geometry: alternativeRoute.geometry }
        : emptyFc
    );

    const recSrc = map.getSource("recommended-route") as
      | maplibregl.GeoJSONSource
      | undefined;
    recSrc?.setData(
      recommendedRoute
        ? { type: "Feature", properties: {}, geometry: recommendedRoute.geometry }
        : emptyFc
    );

    // Highlight selected segment width
    if (map.getLayer("segments-halo")) {
      map.setPaintProperty("segments-halo", "line-width", [
        "case",
        ["==", ["get", "segmentId"], selectedSegmentId || ""],
        12,
        8,
      ]);
    }

    // Refresh HTML landmark & pin markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const node of nodes) {
      const isOrigin = node.nodeId === originNodeId;
      const isDest = node.nodeId === destinationNodeId;
      if (!isOrigin && !isDest && !node.isEssentialDestination) continue;

      const el = document.createElement("button");
      el.type = "button";
      el.style.fontFamily = "Inter, sans-serif";
      el.style.fontSize = "10px";
      el.style.fontWeight = "600";
      el.style.letterSpacing = "0.06em";
      el.style.textTransform = "uppercase";
      el.style.padding = "3px 7px";
      el.style.borderRadius = "3px";
      el.style.whiteSpace = "nowrap";
      el.style.cursor = "pointer";
      el.style.boxShadow = "0 2px 6px rgba(14,22,33,0.22)";

      if (isOrigin) {
        el.style.backgroundColor = "#0D7377";
        el.style.color = "#FFFFFF";
        el.textContent = `START · ${node.label.split("(")[0].trim()}`;
      } else if (isDest) {
        el.style.backgroundColor = "#0E1621";
        el.style.color = "#FFFFFF";
        el.textContent = `DEST · ${node.label.split("(")[0].trim()}`;
      } else {
        el.style.backgroundColor = "rgba(255,255,255,0.94)";
        el.style.color = "#0E1621";
        el.style.border = "1px solid #DDDAD1";
        el.textContent = node.label.replace("IITB ", "").split("(")[0].trim();
      }

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (pinMode === "origin" && onPickOriginNode) {
          onPickOriginNode(node.nodeId);
          setPinMode("inspect");
        } else if (pinMode === "destination" && onPickDestinationNode) {
          onPickDestinationNode(node.nodeId);
          setPinMode("inspect");
        }
      });

      const marker = new maplibregl.Marker({
        element: el,
        anchor: "bottom",
        offset: [0, -8],
      })
        .setLngLat(node.coordinates)
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [
    mapReady,
    nodes,
    visibleSegments,
    originNodeId,
    destinationNodeId,
    recommendedRoute,
    alternativeRoute,
    disqualifiedRoute,
    selectedSegmentId,
    pinMode,
    onPickOriginNode,
    onPickDestinationNode,
  ]);

  return (
    <div className="border border-[#DDDAD1] bg-white rounded-sm overflow-hidden shadow-xs">
      <div className="px-4 py-3 border-b border-[#DDDAD1] bg-[#F6F5F1] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="label-caps text-[#0E1621]">
            PATH PEDESTRIAN NETWORK · {cityLabel}
          </span>
          <span className="text-xs text-[#5A626A]">
            {visibleSegments.length} corridors · {nodes.length} junctions
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onPickOriginNode && (
            <button
              type="button"
              onClick={() =>
                setPinMode((m) => (m === "origin" ? "inspect" : "origin"))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border transition-colors ${
                pinMode === "origin"
                  ? "bg-[#0D7377] text-white border-[#0D7377]"
                  : "bg-white text-[#0E1621] border-[#DDDAD1] hover:border-[#0D7377]"
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pinMode === "origin" ? "Click Map for Start" : "Pin Start"}</span>
            </button>
          )}
          {onPickDestinationNode && (
            <button
              type="button"
              onClick={() =>
                setPinMode((m) =>
                  m === "destination" ? "inspect" : "destination"
                )
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border transition-colors ${
                pinMode === "destination"
                  ? "bg-[#0E1621] text-white border-[#0E1621]"
                  : "bg-white text-[#0E1621] border-[#DDDAD1] hover:border-[#0E1621]"
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {pinMode === "destination" ? "Click Map for Dest" : "Pin Dest"}
              </span>
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs text-[#0E1621] px-2.5 py-1 border border-[#DDDAD1] bg-white cursor-pointer">
            <input
              type="checkbox"
              checked={showBarriers}
              onChange={(e) => setShowBarriers(e.target.checked)}
              className="accent-[#0D7377]"
            />
            <span>Barriers</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#0E1621] px-2.5 py-1 border border-[#DDDAD1] bg-white cursor-pointer">
            <input
              type="checkbox"
              checked={showUnknown}
              onChange={(e) => setShowUnknown(e.target.checked)}
              className="accent-[#0D7377]"
            />
            <span>Unknown</span>
          </label>

          <div
            role="group"
            aria-label="Map or text view switcher"
            className="inline-flex border border-[#DDDAD1] bg-white"
          >
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium ${
                viewMode === "map"
                  ? "bg-[#0E1621] text-white"
                  : "text-[#5A626A] hover:text-[#0E1621]"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium ${
                viewMode === "table"
                  ? "bg-[#0E1621] text-white"
                  : "text-[#5A626A] hover:text-[#0E1621]"
              }`}
            >
              <TableProperties className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Accessible Text List</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === "map" ? (
        <div className={`relative w-full ${heightClass} bg-[#ECEAE3]`}>
          <div
            ref={containerRef}
            className="w-full h-full"
            aria-label="Interactive pedestrian accessibility map"
          />

          <div className="absolute top-3 right-3 z-10 flex flex-col bg-white border border-[#DDDAD1] shadow-sm">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => mapRef.current?.zoomIn()}
              className="p-2 hover:bg-[#ECEAE3] border-b border-[#DDDAD1]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => mapRef.current?.zoomOut()}
              className="p-2 hover:bg-[#ECEAE3] border-b border-[#DDDAD1]"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Reset map center"
              onClick={() =>
                mapRef.current?.flyTo({
                  center: PILOT_AREA_BOUNDS.center,
                  zoom: 15.8,
                })
              }
              className="p-2 hover:bg-[#ECEAE3]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {hoveredSegment && (
            <div className="absolute top-3 left-3 z-10 max-w-xs bg-white/95 backdrop-blur-sm border border-[#DDDAD1] p-3 shadow-md pointer-events-none space-y-1.5">
              <p className="text-xs font-medium text-[#0E1621]">
                {hoveredSegment.name}
              </p>
              <SegmentStatusBadge status={hoveredSegment.verificationStatus} />
              <p className="text-[11px] text-[#5A626A]">
                {hoveredSegment.segmentLength}m · Surface:{" "}
                {hoveredSegment.surface} · Width:{" "}
                {hoveredSegment.measuredWidth !== null
                  ? `${hoveredSegment.measuredWidth}m`
                  : "UNKNOWN"}
              </p>
            </div>
          )}

          <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-10 bg-white/95 backdrop-blur-sm border border-[#DDDAD1] px-3.5 py-2.5 text-[11px] space-y-1.5 shadow-sm">
            <div className="flex items-center gap-1.5 font-medium uppercase tracking-[0.1em] text-[#0E1621]">
              <Layers
                className="w-3.5 h-3.5 text-[#0D7377]"
                aria-hidden="true"
              />
              <span>Map Legend (Colour + Pattern)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1">
              {LEGEND_ITEMS.map((item) => (
                <div key={item.status} className="flex items-center gap-2">
                  <span
                    className="w-5 h-0.5 shrink-0"
                    style={{
                      backgroundColor: item.dashed ? "transparent" : item.color,
                      borderBottom: item.dashed
                        ? `2px dashed ${item.color}`
                        : `2px solid ${item.color}`,
                    }}
                  />
                  <span className="text-[#0E1621]">
                    {item.status.replace(/_/g, " ")}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-[#5A626A]">
              Tiles © Esri & OpenStreetMap contributors · Click any corridor to inspect or report.
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[580px]">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-[#ECEAE3] text-[11px] uppercase tracking-[0.1em] text-[#0E1621]">
              <tr>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Segment</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">State</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Length</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Steps</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Width</th>
                <th className="py-3 px-4 border-b border-[#DDDAD1]">Incline</th>
              </tr>
            </thead>
            <tbody>
              {visibleSegments.map((seg) => (
                <tr
                  key={seg.segmentId}
                  onClick={() => onSelectSegment?.(seg.segmentId)}
                  className="border-b border-[#DDDAD1] hover:bg-[#F6F5F1] cursor-pointer"
                >
                  <td className="py-3 px-4 font-medium text-[#0E1621]">
                    {seg.name}
                  </td>
                  <td className="py-3 px-4">
                    <SegmentStatusBadge status={seg.verificationStatus} />
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {seg.segmentLength} m
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {seg.stepsPresent === "yes"
                      ? `Yes (${seg.stepCount ?? "?"})`
                      : seg.stepsPresent}
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {seg.measuredWidth !== null
                      ? `${seg.measuredWidth} m`
                      : "UNKNOWN"}
                  </td>
                  <td className="py-3 px-4 text-[#5A626A]">
                    {seg.measuredIncline !== null
                      ? `${seg.measuredIncline}%`
                      : "UNKNOWN"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
