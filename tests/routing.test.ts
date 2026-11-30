import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import {
  reviewBarrierReport,
  submitBarrierReport,
} from "@/lib/evidence/evidence-engine";
import { readDb, resetDemoDataset } from "@/lib/storage/repository";
import { getVisionAdapter } from "@/lib/vision/vision-adapter";
import { normalizeOverpassPayload } from "../scripts/import-osm";

let tempDir: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "raahi-test-"));
  process.env.RAAHI_DATA_DIR = tempDir;
  process.env.RAAHI_ENABLE_BEDROCK = "false";
  resetDemoDataset("test-suite");
});

afterEach(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("RAAHI Journey Continuity Engine & Evidence Scenarios", () => {
  it("ROUTE TEST 1: excludes verified staircase on shorter path and chooses step-free alternative", () => {
    const db = readDb();
    const res = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "node-main-gate",
      destinationNodeId: "node-infinite-east",
      profileType: "manual_wheelchair",
    });

    expect(res.status).toBe("ROUTE_AVAILABLE");
    expect(res.recommendedRoute).not.toBeNull();
    expect(res.recommendedRoute!.compatible).toBe(true);
    expect(res.recommendedRoute!.fullyVerified).toBe(true);
    expect(res.recommendedRoute!.segmentIds).toContain("seg-ypoint-ramp");
    expect(res.recommendedRoute!.segmentIds).not.toContain("seg-main-stairs");

    expect(res.disqualifiedShorterRoutes.length).toBeGreaterThan(0);
    expect(res.disqualifiedShorterRoutes[0].segmentIds).toContain("seg-main-stairs");
    expect(res.disqualifiedShorterRoutes[0].totalDistanceMeters).toBeLessThan(
      res.recommendedRoute!.totalDistanceMeters
    );
  });

  it("ROUTE TEST 2: discloses UNKNOWN segment prominently and never claims full verification", () => {
    const db = readDb();
    const res = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "node-library",
      destinationNodeId: "node-powai-lake-path",
      profileType: "manual_wheelchair",
    });

    expect(res.recommendedRoute).toBeNull();
    expect(res.status).toBe("NO_VERIFIED_ROUTE");
    expect(res.primaryMessage).toContain(
      "No fully verified accessible route is currently available."
    );
    expect(res.alternativeRoutes.length).toBeGreaterThan(0);
    const alt = res.alternativeRoutes[0];
    expect(alt.fullyVerified).toBe(false);
    expect(alt.unknownLengthMeters).toBeGreaterThan(0);
    expect(alt.warnings.some((w) => w.includes("UNKNOWN"))).toBe(true);
  });

  it("ROUTE TEST 3: recalculates around newly verified obstruction", () => {
    const beforeDb = readDb();
    const before = calculateContinuityRoutes({
      nodes: beforeDb.nodes,
      segments: beforeDb.segments,
      originNodeId: "node-main-gate",
      destinationNodeId: "node-infinite-east",
      profileType: "manual_wheelchair",
    });
    expect(before.recommendedRoute!.segmentIds).toContain("seg-infinite-mid-east");

    const { report } = submitBarrierReport({
      segmentId: "seg-infinite-mid-east",
      category: "blocked_footpath",
      description: "Scaffolding blocks Infinite Corridor East passage.",
      location: [72.917, 19.13355],
      imageKey: null,
      contributorFingerprintHash: "judge-tester-1",
      isTemporary: false,
      structuredMeasurement: null,
      aiAnalysis: null,
      datasetScope: "synthetic_demo",
    });

    reviewBarrierReport({
      reportId: report.reportId,
      administratorId: "admin-test",
      decision: "VERIFIED",
      notes: "Confirmed obstruction during live judge walkthrough.",
    });

    const afterDb = readDb();
    const after = calculateContinuityRoutes({
      nodes: afterDb.nodes,
      segments: afterDb.segments,
      originNodeId: "node-main-gate",
      destinationNodeId: "node-infinite-east",
      profileType: "manual_wheelchair",
    });

    expect(after.status).toBe("ROUTE_AVAILABLE");
    expect(after.recommendedRoute!.segmentIds).not.toContain(
      "seg-infinite-mid-east"
    );
    expect(after.recommendedRoute!.segmentIds).toContain("seg-sac-promenade");
    expect(after.recommendedRoute!.segmentIds).toContain("seg-sac-lhc");
  });

  it("ROUTE TEST 4: expired temporary obstruction is not treated as permanent barrier", () => {
    const db = readDb();
    const seg = db.segments.find((s) => s.segmentId === "seg-ypoint-ramp")!;
    seg.verificationStatus = "TEMPORARILY_BLOCKED";
    seg.obstructionStatus = "temporarily_blocked";
    seg.obstructionExpiresAt = "2026-10-01T00:00:00.000Z"; // Expired relative to Nov 2026

    const res = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "node-main-gate",
      destinationNodeId: "node-gulmohar-west",
      profileType: "manual_wheelchair",
      now: new Date("2026-11-30T10:00:00.000Z"),
    });

    const allRoutes = [
      ...(res.recommendedRoute ? [res.recommendedRoute] : []),
      ...res.alternativeRoutes,
    ];
    const usesYPoint = allRoutes.some((r) =>
      r.segmentIds.includes("seg-ypoint-ramp")
    );
    expect(usesYPoint).toBe(true);
    const ySeg = allRoutes
      .flatMap((r) => r.segments)
      .find((s) => s.segment.segmentId === "seg-ypoint-ramp")!;
    expect(ySeg.evaluation.isExpiredTemporaryBlock).toBe(true);
    expect(ySeg.evaluation.effectiveStatus).toBe("STALE");
  });

  it("ROUTE TEST 5: two mobility profiles evaluate the same corridor independently", () => {
    const db = readDb();
    // Adjust seg-hostel-west width to 0.98m: fits Manual (min 0.90m), fails Powered (min 1.05m)
    const hostelWest = db.segments.find((s) => s.segmentId === "seg-hostel-west")!;
    hostelWest.measuredWidth = 0.98;

    const manualRes = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "node-hospital-junction",
      destinationNodeId: "node-hostel-12",
      profileType: "manual_wheelchair",
    });

    const poweredRes = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "node-hospital-junction",
      destinationNodeId: "node-hostel-12",
      profileType: "powered_wheelchair",
    });

    expect(manualRes.status).toBe("ROUTE_AVAILABLE");
    expect(poweredRes.status).toBe("NO_VERIFIED_ROUTE");
  });

  it("ROUTE TEST 6: returns explicit NO_VERIFIED_ROUTE when no verified path exists", () => {
    const db = readDb();
    const res = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "node-hostel-12",
      destinationNodeId: "node-powai-lake-path",
      profileType: "powered_wheelchair",
    });

    expect(res.status).toBe("NO_VERIFIED_ROUTE");
    expect(res.recommendedRoute).toBeNull();
    expect(res.primaryMessage).toContain(
      "No fully verified accessible route is currently available."
    );
  });

  it("ROUTE TEST 7: detects duplicates and prevents single-user corroboration inflation", () => {
    const first = submitBarrierReport({
      segmentId: "seg-convo-infinite",
      category: "temporary_obstruction",
      description: "Delivery truck parked across ramp.",
      location: [72.91575, 19.1327],
      imageKey: null,
      contributorFingerprintHash: "user-alpha",
      isTemporary: true,
      validityHours: 24,
      structuredMeasurement: null,
      aiAnalysis: null,
      datasetScope: "synthetic_demo",
    });
    expect(first.duplicateDetected).toBe(false);

    // Same user repeats submission -> flagged duplicate + self-corroboration blocked
    const selfRepeat = submitBarrierReport({
      segmentId: "seg-convo-infinite",
      category: "temporary_obstruction",
      description: "Same truck still parked.",
      location: [72.91576, 19.13271],
      imageKey: null,
      contributorFingerprintHash: "user-alpha",
      isTemporary: true,
      validityHours: 24,
      structuredMeasurement: null,
      aiAnalysis: null,
      datasetScope: "synthetic_demo",
    });
    expect(selfRepeat.duplicateDetected).toBe(true);
    expect(selfRepeat.selfCorroborationBlocked).toBe(true);
    const afterSelf = readDb().reports.find(
      (r) => r.reportId === first.report.reportId
    )!;
    expect(afterSelf.corroborationCount).toBe(1);

    // Independent user confirms -> corroboration increases cleanly
    const secondUser = submitBarrierReport({
      segmentId: "seg-convo-infinite",
      category: "temporary_obstruction",
      description: "Confirmed ramp blocked.",
      location: [72.91574, 19.13269],
      imageKey: null,
      contributorFingerprintHash: "user-beta",
      isTemporary: true,
      validityHours: 24,
      structuredMeasurement: null,
      aiAnalysis: null,
      datasetScope: "synthetic_demo",
    });
    expect(secondUser.duplicateDetected).toBe(true);
    expect(secondUser.selfCorroborationBlocked).toBe(false);
    const afterSecond = readDb().reports.find(
      (r) => r.reportId === first.report.reportId
    )!;
    expect(afterSecond.corroborationCount).toBe(2);
    expect(afterSecond.status).toBe("COMMUNITY_CORROBORATED");
  });

  it("ROUTE TEST 8: operates honestly when AI vision model is unavailable", async () => {
    const vision = getVisionAdapter();
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const analysis = await vision.analyze({
      imageBytes: fakeJpeg,
      mimeType: "image/jpeg",
      userHintCategory: "broken_pavement",
      segmentName: "Infinite Corridor",
    });

    expect(analysis.provider).toBe("manual_fallback");
    expect(analysis.status).toBe("AI_UNAVAILABLE");
    expect(analysis.detectionConfidence).toBeNull(); // Never fabricates confidence
    expect(analysis.questionsForHumanVerification.length).toBeGreaterThan(0);
  });

  it("OSM NORMALIZER: preserves ODbL attribution and never marks unverified OSM ways VERIFIED_ACCESSIBLE", () => {
    const normalized = normalizeOverpassPayload({
      elements: [
        { type: "node", id: 1, lat: 19.13, lon: 72.91 },
        { type: "node", id: 2, lat: 19.131, lon: 72.911 },
        {
          type: "way",
          id: 500,
          nodes: [1, 2],
          tags: { highway: "footway", wheelchair: "yes", surface: "paved" },
        },
      ],
    });
    expect(normalized.attribution).toContain("OpenStreetMap");
    expect(normalized.segments[0].verificationStatus).toBe("UNKNOWN");
  });

  it("BENGALURU NETWORK: routes Majestic -> Church Street and bypasses 100ft Rd encroachments via 12th Main", () => {
    const db = readDb();
    const churchRes = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "blr-majestic",
      destinationNodeId: "blr-church-east",
      profileType: "manual_wheelchair",
    });
    expect(churchRes.status).toBe("ROUTE_AVAILABLE");
    expect(churchRes.recommendedRoute!.segmentIds).toContain("seg-blr-church-street");

    const indiraRes = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: "blr-church-east",
      destinationNodeId: "blr-indiranagar-100ft",
      profileType: "manual_wheelchair",
    });
    expect(indiraRes.status).toBe("ROUTE_AVAILABLE");
    expect(indiraRes.recommendedRoute!.segmentIds).toContain("seg-blr-indiranagar-12main");
    expect(indiraRes.recommendedRoute!.segmentIds).not.toContain("seg-blr-indiranagar-pinch");
  });

  it("CITYWIDE REPORT: persists barrier reports submitted on live city-seg-* corridors", () => {
    const { report } = submitBarrierReport({
      segmentId: "city-seg-0-1",
      customSegmentName: "80ft Road Koramangala (220m)",
      city: "bengaluru",
      category: "broken_pavement",
      description: "Storm drain cover missing near Sony World signal.",
      location: [77.6271, 12.9352],
      imageKey: null,
      contributorFingerprintHash: "blr-field-user",
      isTemporary: false,
      structuredMeasurement: null,
      aiAnalysis: null,
      datasetScope: "field_observation",
    });

    expect(report.segmentId).toMatch(/^seg-city-/);
    const dbAfter = readDb();
    const createdSeg = dbAfter.segments.find((s) => s.segmentId === report.segmentId);
    expect(createdSeg).toBeDefined();
    expect(createdSeg!.city).toBe("bengaluru");
    expect(createdSeg!.verificationStatus).toBe("REPORTED_UNVERIFIED");
    expect(createdSeg!.name).toContain("80ft Road Koramangala");
  });
});
