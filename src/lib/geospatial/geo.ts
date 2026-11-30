import type { GraphNode, GraphSegment } from "@/lib/types/raahi";

const EARTH_RADIUS_METERS = 6371000;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance between two [lng, lat] coordinates in meters.
 */
export function haversineDistanceMeters(
  a: [number, number],
  b: [number, number]
): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function polylineLengthMeters(coords: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineDistanceMeters(coords[i - 1], coords[i]);
  }
  return Math.round(total * 10) / 10;
}

/**
 * Approximate planar projection for small bounded pilot neighborhoods (< 10km)
 * to compute accurate point-to-segment perpendicular distance in meters.
 */
export function pointToSegmentDistanceMeters(
  point: [number, number],
  segCoords: [number, number][]
): number {
  if (segCoords.length === 0) return Infinity;
  if (segCoords.length === 1) return haversineDistanceMeters(point, segCoords[0]);

  const refLatRad = toRadians(point[1]);
  const metersPerDegLat = 111132;
  const metersPerDegLng = 111320 * Math.cos(refLatRad);

  const px = (point[0] - segCoords[0][0]) * metersPerDegLng;
  const py = (point[1] - segCoords[0][1]) * metersPerDegLat;

  let minDist = Infinity;
  for (let i = 1; i < segCoords.length; i++) {
    const ax = (segCoords[i - 1][0] - segCoords[0][0]) * metersPerDegLng;
    const ay = (segCoords[i - 1][1] - segCoords[0][1]) * metersPerDegLat;
    const bx = (segCoords[i][0] - segCoords[0][0]) * metersPerDegLng;
    const by = (segCoords[i][1] - segCoords[0][1]) * metersPerDegLat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-9) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    }
    const projX = ax + t * dx;
    const projY = ay + t * dy;
    const dist = Math.hypot(px - projX, py - projY);
    if (dist < minDist) minDist = dist;
  }
  return Math.round(minDist * 10) / 10;
}

export function findNearestNode(
  coords: [number, number],
  nodes: GraphNode[]
): { node: GraphNode; distanceMeters: number } | null {
  let best: GraphNode | null = null;
  let bestDist = Infinity;
  for (const node of nodes) {
    const d = haversineDistanceMeters(coords, node.coordinates);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best ? { node: best, distanceMeters: Math.round(bestDist) } : null;
}

export function findNearbySegments(
  coords: [number, number],
  segments: GraphSegment[],
  radiusMeters = 250
): Array<{ segment: GraphSegment; distanceMeters: number }> {
  const results: Array<{ segment: GraphSegment; distanceMeters: number }> = [];
  for (const segment of segments) {
    const d = pointToSegmentDistanceMeters(coords, segment.geometry.coordinates);
    if (d <= radiusMeters) {
      results.push({ segment, distanceMeters: d });
    }
  }
  return results.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function graphToFeatureCollection(
  nodes: GraphNode[],
  segments: GraphSegment[]
) {
  return {
    type: "FeatureCollection" as const,
    features: [
      ...segments.map((seg) => ({
        type: "Feature" as const,
        id: seg.segmentId,
        geometry: seg.geometry,
        properties: {
          featureKind: "segment",
          segmentId: seg.segmentId,
          name: seg.name,
          verificationStatus: seg.verificationStatus,
          pedestrianPathType: seg.pedestrianPathType,
          surface: seg.surface,
          stepsPresent: seg.stepsPresent,
          measuredWidth: seg.measuredWidth,
          measuredIncline: seg.measuredIncline,
          segmentLength: seg.segmentLength,
          evidenceConfidence: seg.evidenceConfidence,
        },
      })),
      ...nodes.map((node) => ({
        type: "Feature" as const,
        id: node.nodeId,
        geometry: {
          type: "Point" as const,
          coordinates: node.coordinates,
        },
        properties: {
          featureKind: "node",
          nodeId: node.nodeId,
          label: node.label,
          nodeType: node.nodeType,
          isEssentialDestination: node.isEssentialDestination,
          destinationCategory: node.destinationCategory,
        },
      })),
    ],
  };
}
