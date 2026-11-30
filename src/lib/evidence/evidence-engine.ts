import crypto from "node:crypto";
import type {
  BarrierCategory,
  BarrierReport,
  DatasetScope,
  GraphSegment,
  Observation,
  SegmentVerificationStatus,
  StructuredMeasurement,
  VerificationRecord,
  VisionAnalysisSuggestion,
} from "@/lib/types/raahi";
import { haversineDistanceMeters } from "@/lib/geospatial/geo";
import {
  computeSegmentConfidence,
  readDb,
  writeDb,
} from "@/lib/storage/repository";

const DUPLICATE_RADIUS_METERS = 35;
const DUPLICATE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function submitBarrierReport(params: {
  segmentId: string;
  customSegmentName?: string;
  city?: "mumbai" | "bengaluru";
  category: BarrierCategory;
  description: string;
  location: [number, number];
  imageKey: string | null;
  contributorFingerprintHash: string;
  isTemporary: boolean;
  validityHours?: number;
  structuredMeasurement: StructuredMeasurement | null;
  aiAnalysis: VisionAnalysisSuggestion | null;
  datasetScope: DatasetScope;
  now?: Date;
}): {
  report: BarrierReport;
  observation: Observation;
  duplicateDetected: boolean;
  selfCorroborationBlocked: boolean;
} {
  const now = params.now ?? new Date();
  const db = readDb();
  let segment = db.segments.find((s) => s.segmentId === params.segmentId);
  let targetSegmentId = params.segmentId;

  if (!segment && params.segmentId.startsWith("city-seg-")) {
    const nearby = db.segments.find((s) => {
      const mid = s.geometry.coordinates[0];
      return mid && haversineDistanceMeters(mid, params.location) <= 45;
    });
    if (nearby) {
      segment = nearby;
      targetSegmentId = nearby.segmentId;
    } else {
      const cityTag: "mumbai" | "bengaluru" =
        params.city ?? (params.location[0] > 75 ? "bengaluru" : "mumbai");
      const newSegId = `seg-city-${crypto.randomUUID().slice(0, 8)}`;
      const endCoord: [number, number] = [
        Number((params.location[0] + 0.00045).toFixed(6)),
        Number((params.location[1] + 0.00025).toFixed(6)),
      ];
      const createdSegment: GraphSegment = {
        segmentId: newSegId,
        city: cityTag,
        osmWayId: null,
        name:
          params.customSegmentName?.trim() ||
          `City Street Report (${cityTag === "bengaluru" ? "Bengaluru" : "Mumbai"})`,
        fromNodeId: cityTag === "bengaluru" ? "blr-majestic" : "node-main-gate",
        toNodeId: cityTag === "bengaluru" ? "blr-church-east" : "node-infinite-east",
        geometry: {
          type: "LineString",
          coordinates: [params.location, endCoord],
        },
        segmentLength: 55,
        pedestrianPathType: "sidewalk",
        sidewalkAvailability: "unknown",
        surface: "unknown",
        smoothness: "unknown",
        measuredWidth: params.structuredMeasurement?.usableWidthMeters ?? null,
        estimatedWidth: null,
        measuredIncline: params.structuredMeasurement?.inclinePct ?? null,
        stepsPresent: params.category === "stairs" ? "yes" : "unknown",
        stepCount: null,
        kerbType: "unknown",
        kerbRampAvailable: params.category === "missing_kerb_ramp" ? "no" : "unknown",
        crossingType: "unknown",
        tactilePaving: "unknown",
        restingAvailable: "unknown",
        obstructionStatus: params.isTemporary ? "temporarily_blocked" : "unknown",
        obstructionExpiresAt: null,
        lastObservedAt: now.toISOString(),
        sourceType: "community_report",
        datasetScope: params.datasetScope,
        verificationStatus: "REPORTED_UNVERIFIED",
        evidenceConfidence: 0.45,
        observationIds: [],
        notes: `Community citywide report: ${params.description}`,
        graphVersion: db.segments[0]?.graphVersion ?? "2026.11-path-india-network-v2",
      };
      db.segments.push(createdSegment);
      segment = createdSegment;
      targetSegmentId = newSegId;
    }
  }

  if (!segment) {
    throw new Error(`Unknown segmentId: ${params.segmentId}`);
  }

  // Duplicate detection: match canonical report (duplicateOfReportId === null)
  const matchingExisting = db.reports.find((existing) => {
    if (existing.duplicateOfReportId !== null) return false;
    if (existing.status === "REJECTED" || existing.status === "EXPIRED") {
      return false;
    }
    if (existing.category !== params.category) return false;
    const ageMs = now.getTime() - new Date(existing.createdAt).getTime();
    if (ageMs > DUPLICATE_WINDOW_MS) return false;
    if (existing.segmentId === targetSegmentId) return true;
    return (
      haversineDistanceMeters(existing.location, params.location) <=
      DUPLICATE_RADIUS_METERS
    );
  });

  let duplicateDetected = false;
  let selfCorroborationBlocked = false;
  let duplicateOfReportId: string | null = null;

  if (matchingExisting) {
    duplicateDetected = true;
    duplicateOfReportId = matchingExisting.reportId;
    const alreadySubmittedBySameActor =
      matchingExisting.contributorFingerprintHash ===
        params.contributorFingerprintHash ||
      matchingExisting.corroboratorHashes.includes(
        params.contributorFingerprintHash
      );

    if (alreadySubmittedBySameActor) {
      selfCorroborationBlocked = true;
    } else {
      matchingExisting.corroboratorHashes.push(params.contributorFingerprintHash);
      matchingExisting.corroborationCount =
        matchingExisting.corroboratorHashes.length;
      if (
        matchingExisting.corroborationCount >= 2 &&
        matchingExisting.status === "SUBMITTED"
      ) {
        matchingExisting.status = "COMMUNITY_CORROBORATED";
      }
    }
  }

  const expiresAt =
    params.isTemporary && params.validityHours
      ? new Date(now.getTime() + params.validityHours * 3600 * 1000).toISOString()
      : params.isTemporary
      ? new Date(now.getTime() + 48 * 3600 * 1000).toISOString()
      : null;

  const reportId = `rep-${crypto.randomUUID().slice(0, 8)}`;
  const observationId = `obs-${crypto.randomUUID().slice(0, 8)}`;

  const report: BarrierReport = {
    reportId,
    segmentId: targetSegmentId,
    category: params.category,
    description: params.description,
    location: params.location,
    imageKey: params.imageKey,
    contributorFingerprintHash: params.contributorFingerprintHash,
    corroboratorHashes: [params.contributorFingerprintHash],
    duplicateOfReportId,
    corroborationCount: 1,
    isTemporary: params.isTemporary,
    expiresAt,
    createdAt: now.toISOString(),
    status: "SUBMITTED",
    aiAnalysis: params.aiAnalysis,
    structuredMeasurement: params.structuredMeasurement,
    datasetScope: params.datasetScope,
  };

  const observation: Observation = {
    observationId,
    segmentId: targetSegmentId,
    contributorIdOrAnonymousSource: params.contributorFingerprintHash,
    coordinates: params.location,
    direction: "both",
    observationTimestamp: now.toISOString(),
    evidenceType: "photo_report",
    imageReference: params.imageKey,
    structuredMeasurement: params.structuredMeasurement,
    verificationStatus: "SUBMITTED",
    reviewTimestamp: null,
    sourceConfidence: computeSegmentConfidence({
      verificationStatus: "REPORTED_UNVERIFIED",
      sourceType: "community_report",
      hasMeasurements: Boolean(
        params.structuredMeasurement?.usableWidthMeters ||
          params.structuredMeasurement?.inclinePct
      ),
      corroborationCount: matchingExisting?.corroborationCount ?? 1,
      isStale: false,
    }),
    aiSuggestion: params.aiAnalysis,
    datasetScope: params.datasetScope,
  };

  db.reports.unshift(report);
  db.observations.unshift(observation);
  segment.observationIds.push(observationId);
  if (params.imageKey && params.imageKey.startsWith("pub-")) {
    segment.photoKeys = Array.from(
      new Set([...(segment.photoKeys ?? []), params.imageKey])
    );
  }

  // Do NOT turn unverified submission into VERIFIED_BARRIER immediately unless verified by admin;
  // if segment was UNKNOWN or VERIFIED_ACCESSIBLE, flag REPORTED_UNVERIFIED only if not already VERIFIED_BARRIER
  if (segment.verificationStatus !== "VERIFIED_BARRIER") {
    if (segment.verificationStatus === "UNKNOWN") {
      segment.verificationStatus = "REPORTED_UNVERIFIED";
    }
    segment.lastObservedAt = now.toISOString();
    segment.evidenceConfidence = computeSegmentConfidence({
      verificationStatus: segment.verificationStatus,
      sourceType: segment.sourceType,
      hasMeasurements: segment.measuredWidth !== null,
      corroborationCount: matchingExisting?.corroborationCount ?? 1,
      isStale: false,
    });
  }

  db.auditLogs.push({
    auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: params.contributorFingerprintHash,
    actorRole: "contributor",
    action: duplicateDetected ? "SUBMIT_DUPLICATE_FLAGGED_REPORT" : "SUBMIT_BARRIER_REPORT",
    resourceType: "report",
    resourceId: reportId,
    details: `Segment ${params.segmentId} (${params.category})${
      duplicateDetected ? ` [possible duplicate of ${duplicateOfReportId}]` : ""
    }${selfCorroborationBlocked ? " [self-corroboration blocked]" : ""}`,
    timestamp: now.toISOString(),
  });

  writeDb(db);
  return {
    report,
    observation,
    duplicateDetected,
    selfCorroborationBlocked,
  };
}

export function reviewBarrierReport(params: {
  reportId: string;
  administratorId: string;
  decision: "VERIFIED" | "REJECTED" | "NEEDS_MORE_EVIDENCE";
  notes: string;
  appliedSegmentState?: SegmentVerificationStatus;
  now?: Date;
}): {
  report: BarrierReport;
  verification: VerificationRecord;
} {
  const now = params.now ?? new Date();
  const db = readDb();
  const report = db.reports.find((r) => r.reportId === params.reportId);
  if (!report) {
    throw new Error(`Report not found: ${params.reportId}`);
  }

  const segment = db.segments.find((s) => s.segmentId === report.segmentId);
  if (!segment) {
    throw new Error(`Linked segment not found: ${report.segmentId}`);
  }

  let appliedState: SegmentVerificationStatus | null = null;

  if (params.decision === "VERIFIED") {
    report.status = "VERIFIED";
    appliedState =
      params.appliedSegmentState ??
      (report.isTemporary ? "TEMPORARILY_BLOCKED" : "VERIFIED_BARRIER");

    segment.verificationStatus = appliedState;
    segment.obstructionStatus =
      appliedState === "TEMPORARILY_BLOCKED"
        ? "temporarily_blocked"
        : appliedState === "VERIFIED_BARRIER"
        ? "permanent_barrier"
        : "clear";
    segment.obstructionExpiresAt =
      appliedState === "TEMPORARILY_BLOCKED" ? report.expiresAt : null;
    segment.lastObservedAt = now.toISOString();
    segment.notes = `${report.category.replace(/_/g, " ")}: ${report.description}`;

    if (report.category === "stairs") {
      segment.stepsPresent = "yes";
    }
    if (report.category === "missing_kerb_ramp") {
      segment.kerbRampAvailable = "no";
    }
    if (report.structuredMeasurement?.usableWidthMeters != null) {
      segment.measuredWidth = report.structuredMeasurement.usableWidthMeters;
    }
    if (report.structuredMeasurement?.inclinePct != null) {
      segment.measuredIncline = report.structuredMeasurement.inclinePct;
    }

    segment.evidenceConfidence = computeSegmentConfidence({
      verificationStatus: segment.verificationStatus,
      sourceType: "field_audit",
      hasMeasurements: Boolean(
        segment.measuredWidth !== null || report.imageKey !== null
      ),
      corroborationCount: report.corroborationCount,
      isStale: false,
    });
  } else if (params.decision === "REJECTED") {
    report.status = "REJECTED";
  } else {
    report.status = "UNDER_REVIEW";
  }

  const linkedObs = db.observations.find(
    (o) => o.segmentId === report.segmentId && o.imageReference === report.imageKey
  );
  if (linkedObs) {
    linkedObs.verificationStatus = report.status;
    linkedObs.reviewTimestamp = now.toISOString();
  }

  const verification: VerificationRecord = {
    verificationId: `ver-${crypto.randomUUID().slice(0, 8)}`,
    reportId: report.reportId,
    administratorId: params.administratorId,
    decision: params.decision,
    notes: params.notes,
    appliedSegmentState: appliedState,
    timestamp: now.toISOString(),
  };

  db.verifications.unshift(verification);
  db.auditLogs.push({
    auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: params.administratorId,
    actorRole: "admin",
    action: `REPORT_${params.decision}`,
    resourceType: "report",
    resourceId: report.reportId,
    details: `Decision ${params.decision} on ${report.segmentId}${
      appliedState ? ` -> ${appliedState}` : ""
    }. Notes: ${params.notes}`,
    timestamp: now.toISOString(),
  });

  writeDb(db);
  return { report, verification };
}

export function submitFieldSurvey(params: {
  segmentId: string;
  coordinates: [number, number];
  direction: "forward" | "reverse" | "both" | "unknown";
  notes?: string;
  imageKey: string | null;
  contributorFingerprintHash: string;
  measurement: StructuredMeasurement;
  datasetScope: DatasetScope;
  now?: Date;
}): { observation: Observation } {
  const now = params.now ?? new Date();
  const db = readDb();
  const segment = db.segments.find((s) => s.segmentId === params.segmentId);
  if (!segment) {
    throw new Error(`Segment not found: ${params.segmentId}`);
  }

  const observationId = `surv-${crypto.randomUUID().slice(0, 8)}`;
  const observation: Observation = {
    observationId,
    segmentId: params.segmentId,
    contributorIdOrAnonymousSource: params.contributorFingerprintHash,
    coordinates: params.coordinates,
    direction: params.direction,
    observationTimestamp: now.toISOString(),
    evidenceType: "field_survey",
    imageReference: params.imageKey,
    structuredMeasurement: params.measurement,
    verificationStatus: "SUBMITTED",
    reviewTimestamp: null,
    sourceConfidence: computeSegmentConfidence({
      verificationStatus: "REPORTED_UNVERIFIED",
      sourceType: "field_audit",
      hasMeasurements: Boolean(
        params.measurement.usableWidthMeters !== null ||
          params.measurement.inclinePct !== null
      ),
      corroborationCount: 1,
      isStale: false,
    }),
    aiSuggestion: null,
    datasetScope: params.datasetScope,
  };

  db.observations.unshift(observation);
  segment.observationIds.push(observationId);

  // Update measurable attributes honestly without fabricating missing ones
  if (params.measurement.stairsPresent !== "unknown") {
    segment.stepsPresent = params.measurement.stairsPresent;
  }
  if (params.measurement.kerbTransitionSuitable === "yes") {
    segment.kerbRampAvailable = "yes";
  } else if (params.measurement.kerbTransitionSuitable === "no") {
    segment.kerbRampAvailable = "no";
  }
  if (params.measurement.surfaceCondition !== "unknown") {
    segment.surface = params.measurement.surfaceCondition;
  }
  if (params.measurement.usableWidthMeters !== null) {
    segment.measuredWidth = params.measurement.usableWidthMeters;
  }
  if (params.measurement.inclinePct !== null) {
    segment.measuredIncline = params.measurement.inclinePct;
  }
  if (segment.verificationStatus === "UNKNOWN") {
    segment.verificationStatus = "REPORTED_UNVERIFIED";
  }
  segment.lastObservedAt = now.toISOString();
  if (params.notes) {
    segment.notes = params.notes;
  }

  db.auditLogs.push({
    auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
    actorId: params.contributorFingerprintHash,
    actorRole: "contributor",
    action: "SUBMIT_FIELD_SURVEY",
    resourceType: "survey",
    resourceId: observationId,
    details: `Field survey submitted for segment ${params.segmentId}.`,
    timestamp: now.toISOString(),
  });

  writeDb(db);
  return { observation };
}
