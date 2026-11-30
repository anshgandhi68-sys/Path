import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MAX_EVIDENCE_BYTES,
  validateEvidenceImage,
} from "@/lib/security/upload-security";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/security/auth";
import { GET as adminDashboardGet } from "@/app/api/v1/admin/dashboard/route";
import { POST as adminVerifyPost } from "@/app/api/v1/admin/reports/[reportId]/verify/route";
import { GET as evidenceImageGet } from "@/app/api/v1/evidence/[imageKey]/route";
import { GET as publicEvidenceImageGet } from "@/app/api/v1/evidence/public/[imageKey]/route";
import { POST as reportsPost } from "@/app/api/v1/reports/route";
import {
  resetDemoDataset,
  storePrivateEvidenceImage,
} from "@/lib/storage/repository";
import { canTransitionInterventionToResolved } from "@/lib/intelligence/city-intelligence";
import type { Intervention } from "@/lib/types/raahi";

let tempDir: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "raahi-sec-"));
  process.env.RAAHI_DATA_DIR = tempDir;
  process.env.RAAHI_SESSION_SECRET = "test-only-hmac-secret-32-chars-minimum";
  resetDemoDataset("sec-test");
});

afterEach(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("RAAHI Security, RBAC & Upload Validation Tests", () => {
  it("rejects unauthenticated requests to admin dashboard with 401", async () => {
    const req = new Request("http://localhost/api/v1/admin/dashboard");
    const res = await adminDashboardGet(req);
    expect(res.status).toBe(401);
  });

  it("rejects contributor role attempting admin report verification with 403", async () => {
    const contribToken = signSessionToken({
      userId: "contrib-1",
      role: "contributor",
      displayName: "Contributor",
      exp: Date.now() + 60_000,
    });
    const req = new Request(
      "http://localhost/api/v1/admin/reports/rep-demo-market-01/verify",
      {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${contribToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ notes: "Trying privilege escalation" }),
      }
    );
    const res = await adminVerifyPost(req, {
      params: Promise.resolve({ reportId: "rep-demo-market-01" }),
    });
    expect(res.status).toBe(403);
  });

  it("allows authenticated admin to access City Intelligence dashboard", async () => {
    const adminToken = signSessionToken({
      userId: "admin-1",
      role: "admin",
      displayName: "Admin",
      exp: Date.now() + 60_000,
    });
    const req = new Request("http://localhost/api/v1/admin/dashboard", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    });
    const res = await adminDashboardGet(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.network.criticalBridges.length).toBeGreaterThan(0);
  });

  it("rejects spoofed HTML disguised as JPEG via magic-byte inspection", () => {
    const htmlBytes = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const check = validateEvidenceImage(htmlBytes, "image/jpeg");
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.status).toBe(400);
  });

  it("rejects oversized image exceeding 5 MB with 413", () => {
    const huge = new Uint8Array(MAX_EVIDENCE_BYTES + 10);
    huge[0] = 0xff;
    huge[1] = 0xd8;
    huge[2] = 0xff;
    const check = validateEvidenceImage(huge, "image/jpeg");
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.status).toBe(413);
  });

  it("blocks public access to private evidence photos (403) and allows admin (200)", async () => {
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const key = storePrivateEvidenceImage(validPng, "png");

    const publicReq = new Request(`http://localhost/api/v1/evidence/${key}`);
    const publicRes = await evidenceImageGet(publicReq, {
      params: Promise.resolve({ imageKey: key }),
    });
    expect(publicRes.status).toBe(403);

    const adminToken = signSessionToken({
      userId: "admin-1",
      role: "admin",
      displayName: "Admin",
      exp: Date.now() + 60_000,
    });
    const adminReq = new Request(`http://localhost/api/v1/evidence/${key}`, {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${adminToken}` },
    });
    const adminRes = await evidenceImageGet(adminReq, {
      params: Promise.resolve({ imageKey: key }),
    });
    expect(adminRes.status).toBe(200);
  });

  it("rejects report submissions without explicit user consent (400)", async () => {
    const req = new Request("http://localhost/api/v1/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        segmentId: "seg-main-approach",
        category: "blocked_footpath",
        description: "Test without consent",
        location: [72.916, 19.13],
        consentGiven: false,
      }),
    });
    const res = await reportsPost(req);
    expect(res.status).toBe(400);
  });

  it("prevents marking intervention RESOLVED without supporting evidence", () => {
    const fakeIntervention = {
      evidenceReferences: [],
    } as unknown as Intervention;
    expect(canTransitionInterventionToResolved(fakeIntervention)).toBe(false);
    expect(
      canTransitionInterventionToResolved(fakeIntervention, ["obs-fix-01"])
    ).toBe(true);
  });

  it("allows public street gallery images (pub-*) while blocking private ev-* keys on public endpoint", async () => {
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const pubKey = storePrivateEvidenceImage(validPng, "png", "public_evidence");
    const privKey = storePrivateEvidenceImage(validPng, "png", "private");

    const pubRes = await publicEvidenceImageGet(
      new Request(`http://localhost/api/v1/evidence/public/${pubKey}`),
      { params: Promise.resolve({ imageKey: pubKey }) }
    );
    expect(pubRes.status).toBe(200);

    const blockedPrivRes = await publicEvidenceImageGet(
      new Request(`http://localhost/api/v1/evidence/public/${privKey}`),
      { params: Promise.resolve({ imageKey: privKey }) }
    );
    expect(blockedPrivRes.status).toBe(403);
  });
});
