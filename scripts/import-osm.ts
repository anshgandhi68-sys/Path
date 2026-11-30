/**
 * RAAHI OpenStreetMap / Overpass API Normalizer
 * Respects ODbL attribution ("© OpenStreetMap contributors") and Overpass API usage policies.
 * Usage: npx tsx scripts/import-osm.ts --bbox 19.128,72.908,19.139,72.921 --out .raahi-data/osm-extract.json
 */

import fs from "node:fs";
import path from "node:path";
import type { GraphNode, GraphSegment } from "../src/lib/types/raahi";
import { polylineLengthMeters } from "../src/lib/geospatial/geo";

interface OverpassElement {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements: OverpassElement[];
}

export function mapOsmTagsToSegment(
  way: OverpassElement,
  coordinates: [number, number][],
  fromNodeId: string,
  toNodeId: string
): GraphSegment {
  const tags = way.tags ?? {};
  const highway = tags.highway ?? "footway";
  const stepsPresent: GraphSegment["stepsPresent"] =
    highway === "steps" ? "yes" : tags.steps === "yes" ? "yes" : "unknown";

  const widthParsed = tags.width ? parseFloat(tags.width.replace(/[^0-9.]/g, "")) : NaN;
  const measuredWidth = Number.isFinite(widthParsed) ? widthParsed : null;

  const inclineParsed = tags.incline
    ? parseFloat(tags.incline.replace(/[^0-9.-]/g, ""))
    : NaN;
  const measuredIncline = Number.isFinite(inclineParsed) ? inclineParsed : null;

  const surfaceMap: Record<string, GraphSegment["surface"]> = {
    paved: "paved",
    concrete: "concrete",
    asphalt: "asphalt",
    paving_stones: "paving_stones",
    unpaved: "unpaved",
    gravel: "gravel",
    cobblestone: "cobblestone",
  };

  // Never silently promote unverified OSM tags to VERIFIED_ACCESSIBLE
  const verificationStatus: GraphSegment["verificationStatus"] =
    stepsPresent === "yes" || tags.wheelchair === "no"
      ? "REPORTED_UNVERIFIED"
      : "UNKNOWN";

  return {
    segmentId: `osm-seg-${way.id}`,
    osmWayId: `osm-way-${way.id}`,
    name: tags.name || `OSM ${highway} #${way.id}`,
    fromNodeId,
    toNodeId,
    geometry: {
      type: "LineString",
      coordinates,
    },
    segmentLength: polylineLengthMeters(coordinates),
    pedestrianPathType:
      highway === "steps"
        ? "stairs"
        : tags.footway === "crossing"
        ? "crossing"
        : highway === "pedestrian" || highway === "footway" || highway === "path"
        ? "footway"
        : "sidewalk",
    sidewalkAvailability:
      tags.sidewalk === "both" || tags.sidewalk === "left" || tags.sidewalk === "right"
        ? tags.sidewalk
        : tags.sidewalk === "no"
        ? "none"
        : "unknown",
    surface: (tags.surface && surfaceMap[tags.surface]) || "unknown",
    smoothness:
      tags.smoothness === "excellent" ||
      tags.smoothness === "good" ||
      tags.smoothness === "intermediate" ||
      tags.smoothness === "bad" ||
      tags.smoothness === "very_bad"
        ? tags.smoothness
        : "unknown",
    measuredWidth,
    estimatedWidth: null,
    measuredIncline,
    stepsPresent,
    stepCount: tags.step_count ? parseInt(tags.step_count, 10) || null : null,
    kerbType:
      tags.kerb === "flush" || tags.kerb === "lowered" || tags.kerb === "raised"
        ? tags.kerb
        : "unknown",
    kerbRampAvailable:
      tags.kerb === "flush" || tags.kerb === "lowered"
        ? "yes"
        : tags.kerb === "raised"
        ? "no"
        : "unknown",
    crossingType:
      tags.crossing === "traffic_signals"
        ? "marked_signal"
        : tags.crossing === "zebra" || tags.crossing === "marked"
        ? "zebra"
        : tags.crossing === "unmarked"
        ? "unmarked"
        : "unknown",
    tactilePaving:
      tags.tactile_paving === "yes"
        ? "yes"
        : tags.tactile_paving === "no"
        ? "no"
        : "unknown",
    restingAvailable: "unknown",
    obstructionStatus: stepsPresent === "yes" ? "permanent_barrier" : "unknown",
    obstructionExpiresAt: null,
    lastObservedAt: null,
    sourceType: "osm_import",
    datasetScope: "field_observation",
    verificationStatus,
    evidenceConfidence: measuredWidth !== null || tags.surface ? 0.45 : 0.35,
    observationIds: [],
    notes: "Imported from OpenStreetMap (© OpenStreetMap contributors, ODbL). Requires field verification.",
    graphVersion: "osm-import-v1",
  };
}

export function normalizeOverpassPayload(data: OverpassResponse): {
  attribution: string;
  nodes: GraphNode[];
  segments: GraphSegment[];
} {
  const nodeLookup = new Map<number, [number, number]>();
  for (const el of data.elements) {
    if (el.type === "node" && typeof el.lon === "number" && typeof el.lat === "number") {
      nodeLookup.set(el.id, [el.lon, el.lat]);
    }
  }

  const graphNodes = new Map<string, GraphNode>();
  const segments: GraphSegment[] = [];

  for (const el of data.elements) {
    if (el.type !== "way" || !el.nodes || el.nodes.length < 2) continue;
    const coords: [number, number][] = [];
    for (const nid of el.nodes) {
      const c = nodeLookup.get(nid);
      if (c) coords.push(c);
    }
    if (coords.length < 2) continue;

    const fromId = `osm-node-${el.nodes[0]}`;
    const toId = `osm-node-${el.nodes[el.nodes.length - 1]}`;
    const segment = mapOsmTagsToSegment(el, coords, fromId, toId);
    segments.push(segment);

    if (!graphNodes.has(fromId)) {
      graphNodes.set(fromId, {
        nodeId: fromId,
        label: `Junction ${el.nodes[0]}`,
        coordinates: coords[0],
        nodeType: "intersection",
        connectedSegmentIds: [],
        isEssentialDestination: false,
        destinationCategory: "none",
        graphVersion: "osm-import-v1",
      });
    }
    if (!graphNodes.has(toId)) {
      graphNodes.set(toId, {
        nodeId: toId,
        label: `Junction ${el.nodes[el.nodes.length - 1]}`,
        coordinates: coords[coords.length - 1],
        nodeType: "intersection",
        connectedSegmentIds: [],
        isEssentialDestination: false,
        destinationCategory: "none",
        graphVersion: "osm-import-v1",
      });
    }
    graphNodes.get(fromId)!.connectedSegmentIds.push(segment.segmentId);
    graphNodes.get(toId)!.connectedSegmentIds.push(segment.segmentId);
  }

  return {
    attribution: "© OpenStreetMap contributors (ODbL 1.0)",
    nodes: Array.from(graphNodes.values()),
    segments,
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  if (!args.includes("--fetch")) return;
  const bboxIdx = args.indexOf("--bbox");
  const bbox = bboxIdx >= 0 ? args[bboxIdx + 1] : "19.128,72.908,19.139,72.921";
  const outIdx = args.indexOf("--out");
  const outFile = outIdx >= 0 ? args[outIdx + 1] : ".raahi-data/osm-extract.json";

  const query = `[out:json][timeout:25];(way["highway"~"footway|pedestrian|path|steps|living_street|residential"](${bbox});>;);out body;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "RAAHI-Continuity-Engine/1.0 (IIT-Bombay-Pilot)",
    },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) throw new Error(`Overpass API HTTP ${res.status}`);
  const payload = (await res.json()) as OverpassResponse;
  const normalized = normalizeOverpassPayload(payload);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(normalized, null, 2));
  console.log(
    `Imported ${normalized.nodes.length} nodes and ${normalized.segments.length} segments to ${outFile}`
  );
}

if (typeof require !== "undefined" && require.main === module) {
  runCli().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
