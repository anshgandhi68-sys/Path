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

async function ask(message: string, currentPath = "/") {
  const req = new Request("http://localhost/api/v1/assistant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message, currentPath }),
  });
  return (await assistantPost(req)).json();
}

describe("PATH Voice & AI Copilot Controller", () => {
  it("handles natural greetings and end-call commands", async () => {
    const hello = await ask("Hello");
    expect(hello.reply.toLowerCase()).toContain("hello");
    expect(hello.action.type).toBe("NONE");

    const bye = await ask("End call");
    expect(bye.action.type).toBe("END_CALL");
  });

  it("routes natural-language trip requests to /navigate with origin, dest, and profile", async () => {
    const data = await ask(
      "Take me from Main Gate to Lecture Hall Complex for a powered wheelchair"
    );
    expect(data.action.type).toBe("NAVIGATE");
    expect(data.action.url).toContain("origin=node-main-gate");
    expect(data.action.url).toContain("dest=node-infinite-east");
    expect(data.action.url).toContain("profile=powered_wheelchair");
  });

  it("switches profile, toggles map/table view, scrolls, and clicks buttons by voice", async () => {
    const prof = await ask("Switch to powered wheelchair", "/navigate");
    expect(prof.actions[0].type).toBe("SET_ROUTE");
    expect(prof.actions[0].profileType).toBe("powered_wheelchair");

    const tbl = await ask("Switch to accessible text list", "/navigate");
    expect(tbl.actions[0]).toEqual({ type: "MAP_MODE", mode: "table" });

    const scroll = await ask("Scroll down");
    expect(scroll.action).toEqual({ type: "DOM_SCROLL", direction: "down" });

    const click = await ask("Click Start Navigation");
    expect(click.action).toEqual({
      type: "CLICK_TEXT",
      targetText: "Start Navigation",
    });
  });

  it("dictates barrier report fields and answers live network barrier queries", async () => {
    const fill = await ask(
      "Report broken pavement description tree roots cracked the footpath",
      "/report"
    );
    expect(fill.actions[0].type).toBe("FILL_REPORT");
    expect(fill.actions[0].category).toBe("broken_pavement");
    expect(fill.actions[0].description).toContain("tree roots");

    const storiesRes = await ask("Show me real-life people stories");
    expect(storiesRes.action.url).toBe("/stories");

    const barrierRes = await ask("What barriers exist right now?");
    expect(barrierRes.reply).toContain("Main Gate Footbridge Staircase");

    const blrRes = await ask("Take me from Majestic to Church Street");
    expect(blrRes.action.type).toBe("NAVIGATE");
    expect(blrRes.action.url).toContain("origin=blr-majestic");
    expect(blrRes.action.url).toContain("dest=blr-church-east");
  });

  it("handles fuzzy greetings ('Heello'), CPWD knowledge, segment Q&A, and voice downloads", async () => {
    const fuzzy = await ask("Heello");
    expect(fuzzy.reply.toLowerCase()).toContain("hello");

    const cpwd = await ask("What is the manual wheelchair width limit?");
    expect(cpwd.reply).toContain("0.9");
    expect(cpwd.reply).toContain("8.3%");

    const seg = await ask("Tell me about Church Street");
    expect(seg.reply).toContain("Church Street");
    expect(seg.reply).toContain("3m");

    const dl = await ask("Download GeoJSON", "/navigate");
    expect(dl.actions[0]).toEqual({ type: "DOWNLOAD_ROUTE", format: "geojson" });
  });
});
