import crypto from "node:crypto";
import type {
  EvaluatedRoute,
  GraphNode,
  GraphSegment,
  MobilityConstraints,
  MobilityProfileType,
  RouteCalculationResponse,
  SegmentEvaluation,
  SegmentVerificationStatus,
} from "@/lib/types/raahi";
import { resolveConstraints } from "@/lib/geospatial/profiles";

const STALE_DAYS_THRESHOLD = 90;

export function evaluateSegmentForProfile(
  segment: GraphSegment,
  profileType: MobilityProfileType,
  constraints: MobilityConstraints,
  now: Date = new Date()
): SegmentEvaluation {
  const hardBarrierReasons: string[] = [];
  const warnings: string[] = [];

  let effectiveStatus: SegmentVerificationStatus = segment.verificationStatus;
  let isExpiredTemporaryBlock = false;

  // Temporal obstruction expiry rule
  if (
    segment.verificationStatus === "TEMPORARILY_BLOCKED" ||
    segment.obstructionStatus === "temporarily_blocked"
  ) {
    if (segment.obstructionExpiresAt) {
      const expiresMs = new Date(segment.obstructionExpiresAt).getTime();
      if (!Number.isNaN(expiresMs) && expiresMs <= now.getTime()) {
        isExpiredTemporaryBlock = true;
        effectiveStatus = "STALE";
        warnings.push(
          "Previous temporary obstruction expired — requires fresh field confirmation."
        );
      } else {
        effectiveStatus = "TEMPORARILY_BLOCKED";
        hardBarrierReasons.push(
          `Active temporary obstruction (valid until ${segment.obstructionExpiresAt}).`
        );
      }
    } else {
      effectiveStatus = "TEMPORARILY_BLOCKED";
      hardBarrierReasons.push("Active temporary obstruction reported.");
    }
  }

  // Age-based staleness check
  let isStale = effectiveStatus === "STALE";
  if (segment.lastObservedAt && effectiveStatus === "VERIFIED_ACCESSIBLE") {
    const ageDays =
      (now.getTime() - new Date(segment.lastObservedAt).getTime()) /
      (1000 * 60 * 60 * 24);
    if (ageDays > STALE_DAYS_THRESHOLD) {
      isStale = true;
      effectiveStatus = "STALE";
      warnings.push(
        `Observation is ${Math.floor(ageDays)} days old (> ${STALE_DAYS_THRESHOLD} days threshold).`
      );
    }
  }

  // Hard barrier evaluations (never averaged away)
  if (effectiveStatus === "VERIFIED_BARRIER") {
    hardBarrierReasons.push(
      segment.notes || "Segment has a verified accessibility barrier."
    );
  }

  if (!constraints.allowStairs && segment.stepsPresent === "yes") {
    const countStr = segment.stepCount ? ` (${segment.stepCount} steps)` : "";
    hardBarrierReasons.push(
      `Staircase present${countStr} — incompatible with ${profileType.replace("_", " ")} profile.`
    );
  }

  if (
    segment.measuredWidth !== null &&
    segment.measuredWidth < constraints.minWidthMeters
  ) {
    hardBarrierReasons.push(
      `Measured width ${segment.measuredWidth.toFixed(2)}m is below profile minimum ${constraints.minWidthMeters.toFixed(2)}m.`
    );
  }

  if (
    segment.measuredIncline !== null &&
    Math.abs(segment.measuredIncline) > constraints.maxInclinePct
  ) {
    hardBarrierReasons.push(
      `Measured gradient ${Math.abs(segment.measuredIncline).toFixed(1)}% exceeds profile limit ${constraints.maxInclinePct.toFixed(1)}%.`
    );
  }

  if (constraints.requireKerbRamp && segment.kerbRampAvailable === "no") {
    hardBarrierReasons.push("Missing kerb ramp at transition/crossing.");
  }

  if (constraints.avoidRoughSurfaces && segment.surface === "broken") {
    hardBarrierReasons.push("Broken pavement surface incompatible with wheelchair travel.");
  }

  const isUnknown = effectiveStatus === "UNKNOWN";
  if (isUnknown) {
    warnings.push(
      "Unverified segment: surface, width, and step-free status are UNKNOWN."
    );
  } else if (effectiveStatus === "REPORTED_UNVERIFIED") {
    warnings.push(
      "Community report pending verification — physical conditions not yet confirmed."
    );
  }

  if (segment.measuredWidth === null && !isUnknown) {
    warnings.push("Exact pathway width has not been physically measured.");
  }

  // Soft penalty calculation (only meaningful when feasible === true)
  let softPenaltyMultiplier = 1.0;
  if (isUnknown) softPenaltyMultiplier += 0.65;
  if (effectiveStatus === "REPORTED_UNVERIFIED") softPenaltyMultiplier += 0.45;
  if (isStale) softPenaltyMultiplier += 0.25;
  if (
    constraints.avoidRoughSurfaces &&
    (segment.surface === "gravel" ||
      segment.surface === "cobblestone" ||
      segment.surface === "unpaved")
  ) {
    softPenaltyMultiplier += 0.4;
    warnings.push(`Rough surface (${segment.surface}) increases rolling effort.`);
  }
  if (
    profileType === "limited_mobility" &&
    segment.measuredIncline !== null &&
    Math.abs(segment.measuredIncline) > 6
  ) {
    softPenaltyMultiplier += 0.25;
    warnings.push(`Noticeable incline (${segment.measuredIncline}%).`);
  }

  const feasible = hardBarrierReasons.length === 0;
  const softCost = Math.round(segment.segmentLength * softPenaltyMultiplier * 10) / 10;

  return {
    segmentId: segment.segmentId,
    name: segment.name,
    feasible,
    hardBarrierReasons: Array.from(new Set(hardBarrierReasons)),
    warnings: Array.from(new Set(warnings)),
    effectiveStatus,
    softPenaltyMultiplier,
    softCost,
    isUnknown,
    isStale,
    isExpiredTemporaryBlock,
  };
}

interface DirectedEdge {
  fromNodeId: string;
  toNodeId: string;
  segment: GraphSegment;
  evaluation: SegmentEvaluation;
  weight: number;
  coordinates: [number, number][];
}

function buildAdjacency(
  segments: GraphSegment[],
  evaluations: Map<string, SegmentEvaluation>,
  filterFn: (seg: GraphSegment, ev: SegmentEvaluation) => boolean,
  costFn: (seg: GraphSegment, ev: SegmentEvaluation) => number
): Map<string, DirectedEdge[]> {
  const adj = new Map<string, DirectedEdge[]>();
  for (const seg of segments) {
    const ev = evaluations.get(seg.segmentId)!;
    if (!filterFn(seg, ev)) continue;
    const weight = costFn(seg, ev);
    const forwardCoords = seg.geometry.coordinates;
    const reverseCoords = [...seg.geometry.coordinates].reverse();

    if (!adj.has(seg.fromNodeId)) adj.set(seg.fromNodeId, []);
    if (!adj.has(seg.toNodeId)) adj.set(seg.toNodeId, []);

    adj.get(seg.fromNodeId)!.push({
      fromNodeId: seg.fromNodeId,
      toNodeId: seg.toNodeId,
      segment: seg,
      evaluation: ev,
      weight,
      coordinates: forwardCoords,
    });
    adj.get(seg.toNodeId)!.push({
      fromNodeId: seg.toNodeId,
      toNodeId: seg.fromNodeId,
      segment: seg,
      evaluation: ev,
      weight,
      coordinates: reverseCoords,
    });
  }
  return adj;
}

interface PathResult {
  nodeIds: string[];
  edges: DirectedEdge[];
  totalCost: number;
}

function dijkstra(
  adj: Map<string, DirectedEdge[]>,
  originId: string,
  destId: string,
  blockedNodes: Set<string> = new Set(),
  blockedEdgeKeys: Set<string> = new Set()
): PathResult | null {
  if (blockedNodes.has(originId) || blockedNodes.has(destId)) return null;
  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edge: DirectedEdge }>();
  const visited = new Set<string>();
  const queue: Array<{ nodeId: string; cost: number }> = [
    { nodeId: originId, cost: 0 },
  ];
  dist.set(originId, 0);

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    if (visited.has(current.nodeId)) continue;
    visited.add(current.nodeId);
    if (current.nodeId === destId) break;

    const neighbors = adj.get(current.nodeId) ?? [];
    for (const edge of neighbors) {
      if (blockedNodes.has(edge.toNodeId)) continue;
      const edgeKey = `${edge.fromNodeId}->${edge.toNodeId}:${edge.segment.segmentId}`;
      if (blockedEdgeKeys.has(edgeKey)) continue;

      const alt = current.cost + edge.weight;
      if (alt < (dist.get(edge.toNodeId) ?? Infinity)) {
        dist.set(edge.toNodeId, alt);
        prev.set(edge.toNodeId, { nodeId: current.nodeId, edge });
        queue.push({ nodeId: edge.toNodeId, cost: alt });
      }
    }
  }

  if (!dist.has(destId)) return null;

  const nodeIds: string[] = [destId];
  const edges: DirectedEdge[] = [];
  let curr = destId;
  while (curr !== originId) {
    const step = prev.get(curr);
    if (!step) return null;
    edges.unshift(step.edge);
    nodeIds.unshift(step.nodeId);
    curr = step.nodeId;
  }

  return {
    nodeIds,
    edges,
    totalCost: dist.get(destId)!,
  };
}

/**
 * Yen's K-Shortest Simple Paths algorithm over the constrained pedestrian graph.
 */
function findKShortestPaths(
  adj: Map<string, DirectedEdge[]>,
  originId: string,
  destId: string,
  k: number
): PathResult[] {
  const first = dijkstra(adj, originId, destId);
  if (!first) return [];

  const A: PathResult[] = [first];
  const B: PathResult[] = [];
  const seenSignatures = new Set<string>([
    first.edges.map((e) => e.segment.segmentId).join("|"),
  ]);

  for (let ki = 1; ki < k; ki++) {
    const prevPath = A[ki - 1];
    for (let i = 0; i < prevPath.nodeIds.length - 1; i++) {
      const spurNode = prevPath.nodeIds[i];
      const rootNodes = prevPath.nodeIds.slice(0, i + 1);
      const rootEdges = prevPath.edges.slice(0, i);

      const blockedEdgeKeys = new Set<string>();
      for (const p of A) {
        if (
          p.nodeIds.length > i + 1 &&
          p.nodeIds.slice(0, i + 1).every((n, idx) => n === rootNodes[idx])
        ) {
          const edgeToBlock = p.edges[i];
          blockedEdgeKeys.add(
            `${edgeToBlock.fromNodeId}->${edgeToBlock.toNodeId}:${edgeToBlock.segment.segmentId}`
          );
        }
      }

      const blockedNodes = new Set<string>(rootNodes.slice(0, -1));
      const spurPath = dijkstra(adj, spurNode, destId, blockedNodes, blockedEdgeKeys);
      if (!spurPath) continue;

      const fullNodeIds = [...rootNodes.slice(0, -1), ...spurPath.nodeIds];
      const fullEdges = [...rootEdges, ...spurPath.edges];
      const sig = fullEdges.map((e) => e.segment.segmentId).join("|");
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        const totalCost = fullEdges.reduce((sum, e) => sum + e.weight, 0);
        B.push({ nodeIds: fullNodeIds, edges: fullEdges, totalCost });
      }
    }

    if (B.length === 0) break;
    B.sort((a, b) => a.totalCost - b.totalCost);
    A.push(B.shift()!);
  }

  return A;
}

function buildEvaluatedRoute(
  path: PathResult,
  label: string,
  classification: EvaluatedRoute["classification"],
  constraints: MobilityConstraints,
  disqualifiedShorterInfo?: EvaluatedRoute | null
): EvaluatedRoute {
  const segments = path.edges.map((e) => ({
    segment: e.segment,
    evaluation: e.evaluation,
  }));

  const totalDistanceMeters = Math.round(
    segments.reduce((s, item) => s + item.segment.segmentLength, 0)
  );
  const verifiedLengthMeters = Math.round(
    segments
      .filter((item) => item.evaluation.effectiveStatus === "VERIFIED_ACCESSIBLE")
      .reduce((s, item) => s + item.segment.segmentLength, 0)
  );
  const unknownLengthMeters = Math.round(
    segments
      .filter((item) => item.evaluation.isUnknown)
      .reduce((s, item) => s + item.segment.segmentLength, 0)
  );
  const staleLengthMeters = Math.round(
    segments
      .filter((item) => item.evaluation.isStale)
      .reduce((s, item) => s + item.segment.segmentLength, 0)
  );
  const reportedUnverifiedLengthMeters = Math.round(
    segments
      .filter((item) => item.evaluation.effectiveStatus === "REPORTED_UNVERIFIED")
      .reduce((s, item) => s + item.segment.segmentLength, 0)
  );

  const criticalBarriers = Array.from(
    new Set(segments.flatMap((item) => item.evaluation.hardBarrierReasons))
  );
  const warnings = Array.from(
    new Set(segments.flatMap((item) => item.evaluation.warnings))
  );

  const knownLength = totalDistanceMeters - unknownLengthMeters;
  const evidenceCoverageRatio =
    totalDistanceMeters > 0
      ? Math.round((knownLength / totalDistanceMeters) * 1000) / 1000
      : 0;

  const observationDates = segments
    .map((s) => s.segment.lastObservedAt)
    .filter((d): d is string => Boolean(d))
    .sort();

  const mergedCoords: [number, number][] = [];
  for (const edge of path.edges) {
    for (const coord of edge.coordinates) {
      const prev = mergedCoords[mergedCoords.length - 1];
      if (!prev || prev[0] !== coord[0] || prev[1] !== coord[1]) {
        mergedCoords.push(coord);
      }
    }
  }

  const compatible = criticalBarriers.length === 0;
  const fullyVerified =
    compatible &&
    unknownLengthMeters === 0 &&
    staleLengthMeters === 0 &&
    reportedUnverifiedLengthMeters === 0;

  const estimatedDurationMinutes = Math.max(
    1,
    Math.round(totalDistanceMeters / constraints.travelSpeedMps / 60)
  );

  const limitations: string[] = [
    "Route evaluation reflects last recorded observations and does not guarantee live street safety.",
  ];
  if (unknownLengthMeters > 0) {
    limitations.push(
      `${unknownLengthMeters} m of this route has UNKNOWN accessibility status and requires caution.`
    );
  }
  if (staleLengthMeters > 0) {
    limitations.push(
      `${staleLengthMeters} m relies on stale observations (> 90 days old).`
    );
  }
  if (totalDistanceMeters > constraints.maxAcceptableWalkingMeters) {
    limitations.push(
      `Total distance (${totalDistanceMeters} m) exceeds preferred distance limit (${constraints.maxAcceptableWalkingMeters} m).`
    );
  }

  let explanationSummary = "";
  if (classification === "VERIFIED_ELIGIBLE") {
    explanationSummary = `Selected as a fully verified step-free corridor (${totalDistanceMeters} m, ${verifiedLengthMeters} m verified accessible)`;
    if (disqualifiedShorterInfo && disqualifiedShorterInfo.totalDistanceMeters < totalDistanceMeters) {
      explanationSummary += `, bypassing a shorter ${disqualifiedShorterInfo.totalDistanceMeters} m path blocked by: ${disqualifiedShorterInfo.criticalBarriers.join("; ")}.`;
    } else {
      explanationSummary += ".";
    }
  } else if (classification === "ALTERNATIVE_WITH_UNKNOWN") {
    explanationSummary = `Best-known feasible alternative (${totalDistanceMeters} m), but includes ${unknownLengthMeters + staleLengthMeters + reportedUnverifiedLengthMeters} m of unverified or stale segments. Not fully verified.`;
  } else {
    explanationSummary = `Disqualified shorter path (${totalDistanceMeters} m) — contains critical barrier(s): ${criticalBarriers.join("; ")}.`;
  }

  return {
    routeId: `route-${crypto.randomUUID().slice(0, 8)}`,
    label,
    classification,
    compatible,
    fullyVerified,
    nodeIds: path.nodeIds,
    segmentIds: segments.map((s) => s.segment.segmentId),
    segments,
    geometry: {
      type: "LineString",
      coordinates: mergedCoords,
    },
    totalDistanceMeters,
    estimatedDurationMinutes,
    verifiedLengthMeters,
    unknownLengthMeters,
    staleLengthMeters,
    reportedUnverifiedLengthMeters,
    evidenceCoverageRatio,
    criticalBarriers,
    warnings,
    oldestObservationAt: observationDates[0] ?? null,
    newestObservationAt: observationDates[observationDates.length - 1] ?? null,
    explanationSummary,
    limitations,
  };
}

export function calculateContinuityRoutes(params: {
  nodes: GraphNode[];
  segments: GraphSegment[];
  originNodeId: string;
  destinationNodeId: string;
  profileType: MobilityProfileType;
  customConstraints?: Partial<MobilityConstraints>;
  now?: Date;
}): RouteCalculationResponse {
  const {
    nodes,
    segments,
    originNodeId,
    destinationNodeId,
    profileType,
    customConstraints,
    now = new Date(),
  } = params;

  const constraints = resolveConstraints(profileType, customConstraints);
  const originNode = nodes.find((n) => n.nodeId === originNodeId);
  const destinationNode = nodes.find((n) => n.nodeId === destinationNodeId);

  if (!originNode || !destinationNode) {
    throw new Error("Origin or destination node not found in pedestrian graph.");
  }

  const evaluations = new Map<string, SegmentEvaluation>();
  for (const seg of segments) {
    evaluations.set(
      seg.segmentId,
      evaluateSegmentForProfile(seg, profileType, constraints, now)
    );
  }

  // Pass 3 (Diagnostic): Pure shortest physical path regardless of barriers
  const rawAdj = buildAdjacency(
    segments,
    evaluations,
    () => true,
    (seg) => seg.segmentLength
  );
  const rawShortest = dijkstra(rawAdj, originNodeId, destinationNodeId);
  const rawEvaluated = rawShortest
    ? buildEvaluatedRoute(
        rawShortest,
        "Shortest Physical Path (Unfiltered)",
        "DISQUALIFIED_SHORTER",
        constraints
      )
    : null;
  const disqualifiedShorterRoutes: EvaluatedRoute[] =
    rawEvaluated && !rawEvaluated.compatible ? [rawEvaluated] : [];

  // Pass 1 (Strict Verified Eligible): Feasible + VERIFIED_ACCESSIBLE only
  const verifiedAdj = buildAdjacency(
    segments,
    evaluations,
    (_seg, ev) => ev.feasible && ev.effectiveStatus === "VERIFIED_ACCESSIBLE",
    (_seg, ev) => ev.softCost
  );
  const verifiedPaths = findKShortestPaths(
    verifiedAdj,
    originNodeId,
    destinationNodeId,
    3
  );
  const verifiedRoutes = verifiedPaths.map((p, idx) =>
    buildEvaluatedRoute(
      p,
      idx === 0
        ? "Verified Accessible Route"
        : `Verified Alternative ${idx}`,
      "VERIFIED_ELIGIBLE",
      constraints,
      disqualifiedShorterRoutes[0] ?? null
    )
  );

  // Pass 2 (Feasible with Unknown/Stale/Unverified disclosed)
  const feasibleAdj = buildAdjacency(
    segments,
    evaluations,
    (_seg, ev) =>
      ev.feasible &&
      (constraints.allowUnknownSegments || !ev.isUnknown),
    (_seg, ev) => ev.softCost
  );
  const feasiblePaths = findKShortestPaths(
    feasibleAdj,
    originNodeId,
    destinationNodeId,
    3
  );
  const verifiedSignatures = new Set(
    verifiedRoutes.map((r) => r.segmentIds.join("|"))
  );
  const unverifiedAlternatives = feasiblePaths
    .filter((p) => !verifiedSignatures.has(p.edges.map((e) => e.segment.segmentId).join("|")))
    .map((p, idx) =>
      buildEvaluatedRoute(
        p,
        `Best-Known Alternative ${idx + 1} (Contains Unverified/Stale Sections)`,
        "ALTERNATIVE_WITH_UNKNOWN",
        constraints,
        disqualifiedShorterRoutes[0] ?? null
      )
    );

  let status: RouteCalculationResponse["status"];
  let primaryMessage: string;
  let recommendedRoute: EvaluatedRoute | null = null;
  let alternativeRoutes: EvaluatedRoute[] = [];

  if (verifiedRoutes.length > 0) {
    status = "ROUTE_AVAILABLE";
    recommendedRoute = verifiedRoutes[0];
    alternativeRoutes = [...verifiedRoutes.slice(1), ...unverifiedAlternatives];
    primaryMessage = recommendedRoute.explanationSummary;
  } else if (unverifiedAlternatives.length > 0) {
    status = "NO_VERIFIED_ROUTE";
    recommendedRoute = null;
    alternativeRoutes = unverifiedAlternatives;
    primaryMessage =
      "No fully verified accessible route is currently available. A best-known unverified alternative is shown below with explicit warnings.";
  } else {
    status = "NO_VERIFIED_ROUTE";
    recommendedRoute = null;
    alternativeRoutes = [];
    primaryMessage =
      "No fully verified accessible route is currently available. Every connecting path contains a verified barrier incompatible with your profile.";
  }

  return {
    requestId: `req-${crypto.randomUUID().slice(0, 10)}`,
    profileType,
    constraintsUsed: constraints,
    originNode,
    destinationNode,
    status,
    primaryMessage,
    safetyDisclaimer:
      "RAAHI evaluates recorded evidence and does not guarantee physical safety or unobstructed passage. Street conditions can change unexpectedly.",
    recommendedRoute,
    alternativeRoutes,
    disqualifiedShorterRoutes,
    datasetScopeNote:
      "Pilot graph includes explicitly labelled demonstration data (IIT Bombay Powai Pilot) isolated from live field reports.",
    calculatedAt: now.toISOString(),
  };
}
