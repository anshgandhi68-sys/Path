import type {
  BarrierReport,
  GraphNode,
  GraphSegment,
  Intervention,
  MobilityProfileType,
  PriorityBreakdown,
} from "@/lib/types/raahi";
import { resolveConstraints } from "@/lib/geospatial/profiles";
import { evaluateSegmentForProfile } from "@/lib/routing/continuity-engine";

export interface BottleneckBridge {
  segmentId: string;
  segmentName: string;
  fromLabel: string;
  toLabel: string;
  connectsEssentialDestination: boolean;
  affectedDestinations: string[];
  modelledFindingLabel: string;
}

export interface NetworkIntelligenceSummary {
  totalSegments: number;
  totalLengthMeters: number;
  stateBreakdown: Record<GraphSegment["verificationStatus"], number>;
  verifiedCoveragePct: number;
  articulationNodes: Array<{ nodeId: string; label: string }>;
  criticalBridges: BottleneckBridge[];
  essentialDestinations: Array<{
    nodeId: string;
    label: string;
    category: string;
    accessibleFromMainGate: boolean;
  }>;
  modelledDisclaimer: string;
}

/**
 * Computes Tarjan's Articulation Points & Bridges on the profile-accessible subgraph
 * to detect single-point-of-failure corridors connecting essential destinations.
 */
export function analyzeNetworkBottlenecks(
  nodes: GraphNode[],
  segments: GraphSegment[],
  profileType: MobilityProfileType = "manual_wheelchair"
): NetworkIntelligenceSummary {
  const constraints = resolveConstraints(profileType);
  const stateBreakdown: Record<GraphSegment["verificationStatus"], number> = {
    VERIFIED_ACCESSIBLE: 0,
    VERIFIED_BARRIER: 0,
    REPORTED_UNVERIFIED: 0,
    UNKNOWN: 0,
    STALE: 0,
    TEMPORARILY_BLOCKED: 0,
  };

  let totalLengthMeters = 0;
  let verifiedLength = 0;

  const accessibleSegments: GraphSegment[] = [];
  for (const seg of segments) {
    stateBreakdown[seg.verificationStatus]++;
    totalLengthMeters += seg.segmentLength;
    if (seg.verificationStatus === "VERIFIED_ACCESSIBLE") {
      verifiedLength += seg.segmentLength;
    }
    const ev = evaluateSegmentForProfile(seg, profileType, constraints);
    if (ev.feasible) {
      accessibleSegments.push(seg);
    }
  }

  const adj = new Map<string, Array<{ to: string; seg: GraphSegment }>>();
  for (const node of nodes) {
    adj.set(node.nodeId, []);
  }
  for (const seg of accessibleSegments) {
    adj.get(seg.fromNodeId)?.push({ to: seg.toNodeId, seg });
    adj.get(seg.toNodeId)?.push({ to: seg.fromNodeId, seg });
  }

  const nodeMap = new Map(nodes.map((n) => [n.nodeId, n]));
  const visited = new Set<string>();
  const tin = new Map<string, number>();
  const low = new Map<string, number>();
  const articulationSet = new Set<string>();
  const bridges: GraphSegment[] = [];
  let timer = 0;

  function dfs(v: string, parentId: string | null) {
    visited.add(v);
    tin.set(v, timer);
    low.set(v, timer);
    timer++;
    let children = 0;

    for (const edge of adj.get(v) ?? []) {
      if (edge.to === parentId) continue;
      if (visited.has(edge.to)) {
        low.set(v, Math.min(low.get(v)!, tin.get(edge.to)!));
      } else {
        dfs(edge.to, v);
        low.set(v, Math.min(low.get(v)!, low.get(edge.to)!));
        if (low.get(edge.to)! >= tin.get(v)! && parentId !== null) {
          articulationSet.add(v);
        }
        if (low.get(edge.to)! > tin.get(v)!) {
          bridges.push(edge.seg);
        }
        children++;
      }
    }
    if (parentId === null && children > 1) {
      articulationSet.add(v);
    }
  }

  for (const node of nodes) {
    if (!visited.has(node.nodeId)) {
      dfs(node.nodeId, null);
    }
  }

  // BFS from Main Gate to check which essential destinations are reachable in the feasible subgraph
  const reachableFromMainGate = new Set<string>();
  const startId = nodes.some((n) => n.nodeId === "node-main-gate")
    ? "node-main-gate"
    : nodes[0]?.nodeId;
  if (startId) {
    const q = [startId];
    reachableFromMainGate.add(startId);
    while (q.length > 0) {
      const curr = q.shift()!;
      for (const edge of adj.get(curr) ?? []) {
        if (!reachableFromMainGate.has(edge.to)) {
          reachableFromMainGate.add(edge.to);
          q.push(edge.to);
        }
      }
    }
  }

  const criticalBridges: BottleneckBridge[] = bridges.map((seg) => {
    const fromNode = nodeMap.get(seg.fromNodeId);
    const toNode = nodeMap.get(seg.toNodeId);
    const affected: string[] = [];
    if (fromNode?.isEssentialDestination) affected.push(fromNode.label);
    if (toNode?.isEssentialDestination) affected.push(toNode.label);
    return {
      segmentId: seg.segmentId,
      segmentName: seg.name,
      fromLabel: fromNode?.label ?? seg.fromNodeId,
      toLabel: toNode?.label ?? seg.toNodeId,
      connectsEssentialDestination: affected.length > 0,
      affectedDestinations: affected,
      modelledFindingLabel:
        "MODELLED NETWORK BOTTLENECK (Graph Cut-Edge Analysis — not measured social impact)",
    };
  });

  return {
    totalSegments: segments.length,
    totalLengthMeters: Math.round(totalLengthMeters),
    stateBreakdown,
    verifiedCoveragePct:
      totalLengthMeters > 0
        ? Math.round((verifiedLength / totalLengthMeters) * 100)
        : 0,
    articulationNodes: Array.from(articulationSet).map((id) => ({
      nodeId: id,
      label: nodeMap.get(id)?.label ?? id,
    })),
    criticalBridges,
    essentialDestinations: nodes
      .filter((n) => n.isEssentialDestination)
      .map((n) => ({
        nodeId: n.nodeId,
        label: n.label,
        category: n.destinationCategory,
        accessibleFromMainGate: reachableFromMainGate.has(n.nodeId),
      })),
    modelledDisclaimer:
      "Modelled topological findings derived from the RAAHI Accessibility Graph. Does not represent official municipal certification or measured pedestrian volume.",
  };
}

export interface PriorityWeights {
  barrierSeverity: number;
  verificationConfidence: number;
  independentCorroboration: number;
  evidenceFreshness: number;
  networkCriticality: number;
  essentialDestinationConnectivity: number;
  lackOfAlternatives: number;
}

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeights = {
  barrierSeverity: 0.25,
  verificationConfidence: 0.15,
  independentCorroboration: 0.1,
  evidenceFreshness: 0.1,
  networkCriticality: 0.15,
  essentialDestinationConnectivity: 0.15,
  lackOfAlternatives: 0.1,
};

export function scoreSegmentInterventionPriority(params: {
  segment: GraphSegment;
  nodes: GraphNode[];
  reports: BarrierReport[];
  isCriticalBridge: boolean;
  weights?: PriorityWeights;
}): PriorityBreakdown {
  const {
    segment,
    nodes,
    reports,
    isCriticalBridge,
    weights = DEFAULT_PRIORITY_WEIGHTS,
  } = params;

  const segReports = reports.filter(
    (r) => r.segmentId === segment.segmentId && r.status !== "REJECTED"
  );
  const maxCorrob = Math.max(
    1,
    ...segReports.map((r) => r.corroborationCount)
  );

  const severityVal =
    segment.stepsPresent === "yes" ||
    segment.verificationStatus === "VERIFIED_BARRIER"
      ? 92
      : segment.verificationStatus === "TEMPORARILY_BLOCKED"
      ? 78
      : segment.kerbRampAvailable === "no"
      ? 72
      : 45;

  const confidenceVal = Math.round(segment.evidenceConfidence * 100);
  const corrobVal = Math.min(100, 40 + maxCorrob * 20);

  let freshnessVal = 30;
  if (segment.lastObservedAt) {
    const days =
      (Date.now() - new Date(segment.lastObservedAt).getTime()) /
      (1000 * 60 * 60 * 24);
    freshnessVal = days <= 14 ? 95 : days <= 45 ? 80 : days <= 90 ? 60 : 30;
  }

  const fromNode = nodes.find((n) => n.nodeId === segment.fromNodeId);
  const toNode = nodes.find((n) => n.nodeId === segment.toNodeId);
  const essentialCount =
    (fromNode?.isEssentialDestination ? 1 : 0) +
    (toNode?.isEssentialDestination ? 1 : 0);

  const networkVal = isCriticalBridge ? 95 : essentialCount > 0 ? 75 : 50;
  const destVal = essentialCount === 2 ? 95 : essentialCount === 1 ? 80 : 35;
  const altVal = isCriticalBridge ? 95 : 55;

  const weighted = (v: number, w: number) => Math.round(v * w * 100) / 100;
  const totalScore = Math.round(
    weighted(severityVal, weights.barrierSeverity) +
      weighted(confidenceVal, weights.verificationConfidence) +
      weighted(corrobVal, weights.independentCorroboration) +
      weighted(freshnessVal, weights.evidenceFreshness) +
      weighted(networkVal, weights.networkCriticality) +
      weighted(destVal, weights.essentialDestinationConnectivity) +
      weighted(altVal, weights.lackOfAlternatives)
  );

  return {
    totalScore,
    modelledLabel:
      "MODELLED INFRASTRUCTURE PRIORITY — Configurable Heuristic (not an official municipal classification)",
    factors: {
      barrierSeverity: {
        value: severityVal,
        weight: weights.barrierSeverity,
        weighted: weighted(severityVal, weights.barrierSeverity),
        reason:
          segment.stepsPresent === "yes"
            ? "Hard stair barrier prevents wheelchair passage."
            : `Segment state: ${segment.verificationStatus}.`,
      },
      verificationConfidence: {
        value: confidenceVal,
        weight: weights.verificationConfidence,
        weighted: weighted(confidenceVal, weights.verificationConfidence),
        reason: `Documented evidence confidence score ${segment.evidenceConfidence}.`,
      },
      independentCorroboration: {
        value: corrobVal,
        weight: weights.independentCorroboration,
        weighted: weighted(corrobVal, weights.independentCorroboration),
        reason: `${maxCorrob} independent report/audit record(s).`,
      },
      evidenceFreshness: {
        value: freshnessVal,
        weight: weights.evidenceFreshness,
        weighted: weighted(freshnessVal, weights.evidenceFreshness),
        reason: segment.lastObservedAt
          ? `Last observed ${segment.lastObservedAt.slice(0, 10)}.`
          : "No verified field observation date.",
      },
      networkCriticality: {
        value: networkVal,
        weight: weights.networkCriticality,
        weighted: weighted(networkVal, weights.networkCriticality),
        reason: isCriticalBridge
          ? "Graph bridge / articulation corridor."
          : "Connected campus corridor.",
      },
      essentialDestinationConnectivity: {
        value: destVal,
        weight: weights.essentialDestinationConnectivity,
        weighted: weighted(destVal, weights.essentialDestinationConnectivity),
        reason:
          essentialCount > 0
            ? `Adjacent to ${essentialCount} essential destination node(s).`
            : "Secondary connector segment.",
      },
      lackOfAlternatives: {
        value: altVal,
        weight: weights.lackOfAlternatives,
        weighted: weighted(altVal, weights.lackOfAlternatives),
        reason: isCriticalBridge
          ? "No parallel step-free bypass exists."
          : "Alternative pedestrian path available with detour.",
      },
    },
  };
}

export function canTransitionInterventionToResolved(
  intervention: Intervention,
  newEvidenceRefs?: string[]
): boolean {
  const combined = new Set([
    ...intervention.evidenceReferences,
    ...(newEvidenceRefs ?? []),
  ]);
  return combined.size > 0;
}
