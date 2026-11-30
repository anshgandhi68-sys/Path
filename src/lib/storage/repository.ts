import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  AuditLog,
  BarrierReport,
  GraphNode,
  GraphSegment,
  Intervention,
  MobilityProfile,
  Observation,
  RouteCalculationResponse,
  VerificationRecord,
} from "@/lib/types/raahi";
import {
  INITIAL_DEMO_INTERVENTIONS,
  INITIAL_DEMO_OBSERVATIONS,
  INITIAL_DEMO_REPORTS,
  INITIAL_PILOT_NODES,
  INITIAL_PILOT_SEGMENTS,
} from "@/lib/geospatial/pilot-graph";
import { DEFAULT_PROFILES } from "@/lib/geospatial/profiles";
import { sanitizeImageKey } from "@/lib/security/upload-security";

export interface RaahiDatabaseState {
  nodes: GraphNode[];
  segments: GraphSegment[];
  observations: Observation[];
  reports: BarrierReport[];
  verifications: VerificationRecord[];
  interventions: Intervention[];
  auditLogs: AuditLog[];
  profiles: Record<string, MobilityProfile>;
}

function getDataDir(): string {
  return process.env.RAAHI_DATA_DIR || path.join(process.cwd(), ".raahi-data");
}

function getDbFilePath(): string {
  return path.join(getDataDir(), "raahi-db.json");
}

function getEvidenceDir(): string {
  return path.join(getDataDir(), "evidence");
}

function createInitialState(): RaahiDatabaseState {
  return {
    nodes: structuredClone(INITIAL_PILOT_NODES),
    segments: structuredClone(INITIAL_PILOT_SEGMENTS),
    observations: structuredClone(INITIAL_DEMO_OBSERVATIONS),
    reports: structuredClone(INITIAL_DEMO_REPORTS),
    verifications: [],
    interventions: structuredClone(INITIAL_DEMO_INTERVENTIONS),
    auditLogs: [
      {
        auditId: "audit-seed-01",
        actorId: "system",
        actorRole: "system",
        action: "SEED_DEMO_DATASET",
        resourceType: "demo_dataset",
        resourceId: "iitb-powai-pilot",
        details:
          "Initialized IIT Bombay Powai synthetic demonstration graph (isolated from live field records).",
        timestamp: "2026-11-26T08:00:00.000Z",
      },
    ],
    profiles: structuredClone(DEFAULT_PROFILES),
  };
}

export function readDb(): RaahiDatabaseState {
  const dbPath = getDbFilePath();
  if (!fs.existsSync(dbPath)) {
    const initial = createInitialState();
    writeDb(initial);
    return initial;
  }
  const raw = fs.readFileSync(dbPath, "utf8");
  return JSON.parse(raw) as RaahiDatabaseState;
}

export function writeDb(state: RaahiDatabaseState): void {
  const dir = getDataDir();
  fs.mkdirSync(dir, { recursive: true });
  const dbPath = getDbFilePath();
  const tmpPath = `${dbPath}.${crypto.randomUUID().slice(0, 8)}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpPath, dbPath);
}

/**
 * Resets synthetic_demo records back to deterministic baseline while preserving genuine field_observation records.
 */
export function resetDemoDataset(actorId = "demo-user"): RaahiDatabaseState {
  const current = readDb();
  const fieldReports = current.reports.filter(
    (r) => r.datasetScope === "field_observation"
  );
  const fieldObservations = current.observations.filter(
    (o) => o.datasetScope === "field_observation"
  );
  const fieldInterventions = current.interventions.filter(
    (i) => i.datasetScope === "field_observation"
  );

  const fresh = createInitialState();
  fresh.reports = [...fresh.reports, ...fieldReports];
  fresh.observations = [...fresh.observations, ...fieldObservations];
  fresh.interventions = [...fresh.interventions, ...fieldInterventions];
  fresh.auditLogs = [
    ...current.auditLogs.slice(-50),
    {
      auditId: `audit-${crypto.randomUUID().slice(0, 8)}`,
      actorId,
      actorRole: "system",
      action: "RESET_DEMO_DATASET",
      resourceType: "demo_dataset",
      resourceId: "iitb-powai-pilot",
      details: "Reset synthetic demonstration data to clean baseline.",
      timestamp: new Date().toISOString(),
    },
  ];
  writeDb(fresh);
  return fresh;
}

/**
 * Documented deterministic confidence calculation (Section 08).
 */
export function computeSegmentConfidence(params: {
  verificationStatus: GraphSegment["verificationStatus"];
  sourceType: GraphSegment["sourceType"];
  hasMeasurements: boolean;
  corroborationCount: number;
  isStale: boolean;
}): number {
  const {
    verificationStatus,
    sourceType,
    hasMeasurements,
    corroborationCount,
    isStale,
  } = params;

  if (verificationStatus === "UNKNOWN") return 0;

  let score = 0.35;
  if (sourceType === "osm_import") {
    score = 0.35 + (hasMeasurements ? 0.1 : 0);
  } else if (verificationStatus === "REPORTED_UNVERIFIED") {
    score = Math.min(0.7, 0.45 + Math.max(0, corroborationCount - 1) * 0.1);
  } else if (
    verificationStatus === "VERIFIED_ACCESSIBLE" ||
    verificationStatus === "VERIFIED_BARRIER" ||
    verificationStatus === "TEMPORARILY_BLOCKED"
  ) {
    score =
      0.85 +
      (hasMeasurements ? 0.1 : 0) +
      (corroborationCount > 1 ? 0.05 : 0);
  } else if (verificationStatus === "STALE") {
    score = 0.7;
  }

  if (isStale) score = Math.max(0.2, score - 0.15);
  return Math.round(Math.min(1, Math.max(0, score)) * 100) / 100;
}

export function storePrivateEvidenceImage(
  bytes: Uint8Array,
  extension: string,
  visibility: "private" | "public_evidence" = "private"
): string {
  const dir = getEvidenceDir();
  fs.mkdirSync(dir, { recursive: true });
  const prefix = visibility === "public_evidence" ? "pub" : "ev";
  const key = `${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  fs.writeFileSync(path.join(dir, key), bytes);
  return key;
}

export function readPrivateEvidenceImage(imageKey: string): Buffer | null {
  const safe = sanitizeImageKey(imageKey);
  if (!safe) return null;
  const target = path.join(getEvidenceDir(), safe);
  if (!fs.existsSync(target)) return null;
  return fs.readFileSync(target);
}

export function readPublicEvidenceImage(imageKey: string): Buffer | null {
  const safe = sanitizeImageKey(imageKey);
  if (!safe || !safe.startsWith("pub-")) return null;
  const target = path.join(getEvidenceDir(), safe);
  if (!fs.existsSync(target)) return null;
  return fs.readFileSync(target);
}

// Ephemeral in-memory route snapshot cache (TTL 30 min — never stores personal journey history permanently)
const routeCache = new Map<
  string,
  { data: RouteCalculationResponse; expiresAt: number }
>();

export function cacheRouteResult(res: RouteCalculationResponse): void {
  const ttlMs = 30 * 60 * 1000;
  const now = Date.now();
  for (const [key, entry] of routeCache.entries()) {
    if (entry.expiresAt < now) routeCache.delete(key);
  }
  const cacheObj = { data: res, expiresAt: now + ttlMs };
  routeCache.set(res.requestId, cacheObj);
  if (res.recommendedRoute) {
    routeCache.set(res.recommendedRoute.routeId, cacheObj);
  }
  for (const alt of res.alternativeRoutes) {
    routeCache.set(alt.routeId, cacheObj);
  }
}

export function getCachedRouteResult(
  id: string
): RouteCalculationResponse | null {
  const entry = routeCache.get(id);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    routeCache.delete(id);
    return null;
  }
  return entry.data;
}
