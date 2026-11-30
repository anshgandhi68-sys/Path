import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as assistantPost } from "@/app/api/v1/assistant/route";
import { resetDemoDataset } from "@/lib/storage/repository";

let tempDir: string;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "path-assist-"));
  process.env.RAAHI_DATA_DIR = tempDir;
  resetDemoDataset("assistant-test");
});

afterEach(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("PATH Voice & AI Copilot Controller", () => {
  it("routes natural-language trip requests to /navigate with origin, dest, and profile", async () => {
    const req = new Request("http://localhost/api/v1/assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: "Take me from Main Gate to Lecture Hall Complex for a powered wheelchair",
      }),
    });
    const res = await assistantPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.action.type).toBe("NAVIGATE");
    expect(data.action.url).toContain("/navigate?");
    expect(data.action.url).toContain("origin=node-main-gate");
    expect(data.action.url).toContain("dest=node-infinite-east");
    expect(data.action.url).toContain("profile=powered_wheelchair");
  });

  it("opens /stories, /report, and answers live network barrier queries", async () => {
    const storiesRes = await (
      await assistantPost(
        new Request("http://localhost/api/v1/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: "Show me real-life people stories" }),
        })
      )
    ).json();
    expect(storiesRes.action.url).toBe("/stories");

    const reportRes = await (
      await assistantPost(
        new Request("http://localhost/api/v1/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: "I want to report broken pavement" }),
        })
      )
    ).json();
    expect(reportRes.action.url).toBe("/report?category=broken_pavement");

    const barrierRes = await (
      await assistantPost(
        new Request("http://localhost/api/v1/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: "What barriers exist right now?" }),
        })
      )
    ).json();
    expect(barrierRes.reply).toContain("Main Gate Footbridge Staircase");
  });
});
