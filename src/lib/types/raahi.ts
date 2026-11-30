import { z } from "zod";

export const DATA_STATES = [
  "VERIFIED_ACCESSIBLE",
  "VERIFIED_BARRIER",
  "REPORTED_UNVERIFIED",
  "UNKNOWN",
  "STALE",
  "TEMPORARILY_BLOCKED",
] as const;

export type SegmentVerificationStatus = (typeof DATA_STATES)[number];

export const MOBILITY_PROFILE_TYPES = [
  "manual_wheelchair",
  "powered_wheelchair",
  "limited_mobility",
] as const;

export type MobilityProfileType = (typeof MOBILITY_PROFILE_TYPES)[number];

export const EVIDENCE_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "COMMUNITY_CORROBORATED",
  "VERIFIED",
  "REJECTED",
  "EXPIRED",
] as const;

export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

export const INTERVENTION_STATUSES = [
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "EVIDENCE_SUBMITTED",
  "UNDER_VERIFICATION",
  "RESOLVED",
  "REOPENED",
] as const;

export type InterventionStatus = (typeof INTERVENTION_STATUSES)[number];

export const BARRIER_CATEGORIES = [
  "stairs",
  "missing_kerb_ramp",
  "broken_pavement",
  "narrow_passage",
  "steep_ramp",
  "temporary_obstruction",
  "blocked_footpath",
  "inaccessible_crossing",
  "missing_footpath",
] as const;

export type BarrierCategory = (typeof BARRIER_CATEGORIES)[number];

export type DatasetScope = "synthetic_demo" | "field_observation";

export interface MobilityConstraints {
  minWidthMeters: number;
  maxInclinePct: number;
  allowStairs: boolean;
  requireKerbRamp: boolean;
  maxAcceptableWalkingMeters: number;
  allowUnknownSegments: boolean;
  avoidRoughSurfaces: boolean;
  travelSpeedMps: number;
}

export interface MobilityProfile {
  profileId: string;
  userId: string;
  profileType: MobilityProfileType;
  label: string;
  description: string;
  configurableConstraints: MobilityConstraints;
  thresholdSource: string;
  updatedAt: string;
}

export interface GraphNode {
  nodeId: string;
  city?: "mumbai" | "bengaluru";
  label: string;
  coordinates: [number, number]; // [lng, lat]
  nodeType:
    | "intersection"
    | "junction"
    | "crossing_entry"
    | "crossing_exit"
    | "ramp_connection"
    | "sidewalk_endpoint"
    | "connector";
  connectedSegmentIds: string[];
  isEssentialDestination: boolean;
  destinationCategory:
    | "hospital"
    | "transit"
    | "academic"
    | "hostel"
    | "market"
    | "none";
  graphVersion: string;
}

export interface GraphSegment {
  segmentId: string;
  city?: "mumbai" | "bengaluru";
  osmWayId: string | null;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  segmentLength: number; // meters
  pedestrianPathType:
    | "sidewalk"
    | "footway"
    | "crossing"
    | "ramp"
    | "stairs"
    | "connector"
    | "shared_street";
  sidewalkAvailability: "both" | "left" | "right" | "none" | "unknown";
  surface:
    | "paved"
    | "concrete"
    | "asphalt"
    | "paving_stones"
    | "unpaved"
    | "gravel"
    | "cobblestone"
    | "broken"
    | "unknown";
  smoothness:
    | "excellent"
    | "good"
    | "intermediate"
    | "bad"
    | "very_bad"
    | "unknown";
  measuredWidth: number | null;
  estimatedWidth: number | null;
  measuredIncline: number | null;
  stepsPresent: "yes" | "no" | "unknown";
  stepCount: number | null;
  kerbType: "flush" | "lowered" | "raised" | "unknown";
  kerbRampAvailable: "yes" | "no" | "unknown";
  crossingType: "marked_signal" | "zebra" | "unmarked" | "none" | "unknown";
  tactilePaving: "yes" | "no" | "unknown";
  restingAvailable: "yes" | "no" | "unknown";
  obstructionStatus:
    | "clear"
    | "temporarily_blocked"
    | "permanent_barrier"
    | "unknown";
  obstructionExpiresAt: string | null;
  lastObservedAt: string | null;
  sourceType:
    | "field_audit"
    | "osm_import"
    | "synthetic_demo"
    | "community_report";
  datasetScope: DatasetScope;
  verificationStatus: SegmentVerificationStatus;
  evidenceConfidence: number;
  observationIds: string[];
  photoKeys?: string[];
  notes: string;
  graphVersion: string;
}

export interface VisionAnalysisSuggestion {
  provider: "bedrock" | "manual_fallback";
  status: "COMPLETED" | "AI_UNAVAILABLE";
  modelName: string;
  processingTimestamp: string;
  suggestedCategory: BarrierCategory | null;
  visibleObstacleDescription: string;
  detectionConfidence: number | null; // null when AI unavailable — never fabricated
  identifiedRegionHint: string | null;
  potentialSeverity: "critical" | "moderate" | "advisory" | "unknown";
  questionsForHumanVerification: string[];
  limitationsNote: string;
}

export interface StructuredMeasurement {
  pathPresent: "yes" | "no" | "unknown";
  continuous: "yes" | "no" | "unknown";
  stairsPresent: "yes" | "no" | "unknown";
  rampPresent: "yes" | "no" | "unknown";
  kerbTransitionSuitable: "yes" | "no" | "unknown";
  surfaceCondition: GraphSegment["surface"];
  usableWidthMeters: number | null; // null means UNKNOWN
  inclinePct: number | null; // null means UNKNOWN
  obstructionPresent: "yes" | "no" | "unknown";
  crossingAvailable: "yes" | "no" | "unknown";
}

export interface Observation {
  observationId: string;
  segmentId: string;
  contributorIdOrAnonymousSource: string;
  coordinates: [number, number];
  direction: "forward" | "reverse" | "both" | "unknown";
  observationTimestamp: string;
  evidenceType: "photo_report" | "field_survey" | "admin_inspection";
  imageReference: string | null;
  structuredMeasurement: StructuredMeasurement | null;
  verificationStatus: EvidenceStatus;
  reviewTimestamp: string | null;
  sourceConfidence: number;
  aiSuggestion: VisionAnalysisSuggestion | null;
  datasetScope: DatasetScope;
}

export interface BarrierReport {
  reportId: string;
  segmentId: string;
  category: BarrierCategory;
  description: string;
  location: [number, number];
  imageKey: string | null;
  imageVisibility?: "public_evidence" | "private";
  contributorFingerprintHash: string;
  corroboratorHashes: string[];
  duplicateOfReportId: string | null;
  corroborationCount: number;
  isTemporary: boolean;
  expiresAt: string | null;
  createdAt: string;
  status: EvidenceStatus;
  aiAnalysis: VisionAnalysisSuggestion | null;
  structuredMeasurement: StructuredMeasurement | null;
  datasetScope: DatasetScope;
}

export interface VerificationRecord {
  verificationId: string;
  reportId: string;
  administratorId: string;
  decision: "VERIFIED" | "REJECTED" | "NEEDS_MORE_EVIDENCE";
  notes: string;
  appliedSegmentState: SegmentVerificationStatus | null;
  timestamp: string;
}

export interface PriorityBreakdown {
  totalScore: number;
  modelledLabel: string;
  factors: {
    barrierSeverity: { value: number; weight: number; weighted: number; reason: string };
    verificationConfidence: { value: number; weight: number; weighted: number; reason: string };
    independentCorroboration: { value: number; weight: number; weighted: number; reason: string };
    evidenceFreshness: { value: number; weight: number; weighted: number; reason: string };
    networkCriticality: { value: number; weight: number; weighted: number; reason: string };
    essentialDestinationConnectivity: { value: number; weight: number; weighted: number; reason: string };
    lackOfAlternatives: { value: number; weight: number; weighted: number; reason: string };
  };
}

export interface Intervention {
  interventionId: string;
  segmentId: string;
  title: string;
  priorityBreakdown: PriorityBreakdown;
  assignedStatus: InterventionStatus;
  assignedTo: string | null;
  evidenceReferences: string[];
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
  datasetScope: DatasetScope;
}

export interface AuditLog {
  auditId: string;
  actorId: string;
  actorRole: "admin" | "moderator" | "contributor" | "system";
  action: string;
  resourceType:
    | "report"
    | "segment"
    | "intervention"
    | "survey"
    | "demo_dataset"
    | "auth";
  resourceId: string;
  details: string;
  timestamp: string;
}

export interface SegmentEvaluation {
  segmentId: string;
  name: string;
  feasible: boolean;
  hardBarrierReasons: string[];
  warnings: string[];
  effectiveStatus: SegmentVerificationStatus;
  softPenaltyMultiplier: number;
  softCost: number;
  isUnknown: boolean;
  isStale: boolean;
  isExpiredTemporaryBlock: boolean;
}

export interface EvaluatedRoute {
  routeId: string;
  label: string;
  classification:
    | "VERIFIED_ELIGIBLE"
    | "ALTERNATIVE_WITH_UNKNOWN"
    | "DISQUALIFIED_SHORTER";
  compatible: boolean;
  fullyVerified: boolean;
  nodeIds: string[];
  segmentIds: string[];
  segments: Array<{
    segment: GraphSegment;
    evaluation: SegmentEvaluation;
  }>;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  totalDistanceMeters: number;
  estimatedDurationMinutes: number;
  verifiedLengthMeters: number;
  unknownLengthMeters: number;
  staleLengthMeters: number;
  reportedUnverifiedLengthMeters: number;
  evidenceCoverageRatio: number; // Strictly coverage of known data — NOT accessibility %
  criticalBarriers: string[];
  warnings: string[];
  oldestObservationAt: string | null;
  newestObservationAt: string | null;
  explanationSummary: string;
  limitations: string[];
}

export interface RouteCalculationResponse {
  requestId: string;
  profileType: MobilityProfileType;
  constraintsUsed: MobilityConstraints;
  originNode: GraphNode;
  destinationNode: GraphNode;
  status: "ROUTE_AVAILABLE" | "ONLY_UNVERIFIED_ALTERNATIVE" | "NO_VERIFIED_ROUTE";
  primaryMessage: string;
  safetyDisclaimer: string;
  recommendedRoute: EvaluatedRoute | null;
  alternativeRoutes: EvaluatedRoute[];
  disqualifiedShorterRoutes: EvaluatedRoute[];
  datasetScopeNote: string;
  calculatedAt: string;
}

// Zod Input Validation Schemas
export const MobilityConstraintsSchema = z.object({
  minWidthMeters: z.number().min(0.6).max(2.5),
  maxInclinePct: z.number().min(2).max(20),
  allowStairs: z.boolean(),
  requireKerbRamp: z.boolean(),
  maxAcceptableWalkingMeters: z.number().min(100).max(10000),
  allowUnknownSegments: z.boolean(),
  avoidRoughSurfaces: z.boolean(),
  travelSpeedMps: z.number().min(0.3).max(2.5),
});

export const RouteCalculateRequestSchema = z.object({
  originNodeId: z.string().min(1).max(80).optional(),
  destinationNodeId: z.string().min(1).max(80).optional(),
  originCoords: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  destinationCoords: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  profileType: z.enum(MOBILITY_PROFILE_TYPES),
  customConstraints: MobilityConstraintsSchema.partial().optional(),
  includeDemoData: z.boolean().optional().default(true),
});

export const StructuredMeasurementSchema = z.object({
  pathPresent: z.enum(["yes", "no", "unknown"]),
  continuous: z.enum(["yes", "no", "unknown"]),
  stairsPresent: z.enum(["yes", "no", "unknown"]),
  rampPresent: z.enum(["yes", "no", "unknown"]),
  kerbTransitionSuitable: z.enum(["yes", "no", "unknown"]),
  surfaceCondition: z.enum([
    "paved",
    "concrete",
    "asphalt",
    "paving_stones",
    "unpaved",
    "gravel",
    "cobblestone",
    "broken",
    "unknown",
  ]),
  usableWidthMeters: z.number().min(0.2).max(10).nullable(),
  inclinePct: z.number().min(0).max(45).nullable(),
  obstructionPresent: z.enum(["yes", "no", "unknown"]),
  crossingAvailable: z.enum(["yes", "no", "unknown"]),
});

export const CreateReportRequestSchema = z.object({
  segmentId: z.string().min(2).max(80),
  customSegmentName: z.string().trim().min(2).max(160).optional(),
  city: z.enum(["mumbai", "bengaluru"]).optional(),
  category: z.enum(BARRIER_CATEGORIES),
  description: z.string().trim().min(5).max(1000),
  location: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  imageKey: z.string().max(200).nullable().optional(),
  isTemporary: z.boolean().default(false),
  validityHours: z.number().min(1).max(720).optional(),
  consentGiven: z.literal(true),
  structuredMeasurement: StructuredMeasurementSchema.nullable().optional(),
  aiAnalysis: z.any().nullable().optional(),
  datasetScope: z.enum(["synthetic_demo", "field_observation"]).default("synthetic_demo"),
});

export const CreateSurveyRequestSchema = z.object({
  segmentId: z.string().min(2).max(80),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  direction: z.enum(["forward", "reverse", "both", "unknown"]).default("both"),
  notes: z.string().trim().max(1000).optional(),
  imageKey: z.string().max(200).nullable().optional(),
  consentGiven: z.literal(true),
  measurement: StructuredMeasurementSchema,
  datasetScope: z.enum(["synthetic_demo", "field_observation"]).default("field_observation"),
});
