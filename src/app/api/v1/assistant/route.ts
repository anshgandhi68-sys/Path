import { NextResponse } from "next/server";
import { z } from "zod";
import { readDb } from "@/lib/storage/repository";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import { analyzeNetworkBottlenecks } from "@/lib/intelligence/city-intelligence";
import type {
  BarrierCategory,
  GraphNode,
  MobilityProfileType,
} from "@/lib/types/raahi";

const AssistantRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  currentPath: z.string().max(200).optional(),
});

export type CopilotAction =
  | { type: "NAVIGATE"; url: string; label: string }
  | { type: "DOM_SCROLL"; direction: "down" | "up" | "top" }
  | { type: "NONE" };

const NODE_ALIASES: Array<{ nodeId: string; keywords: string[] }> = [
  { nodeId: "node-main-gate", keywords: ["main gate", "bus stop", "entrance", "gate"] },
  { nodeId: "node-infinite-east", keywords: ["lecture hall", "lhc", "infinite east", "classroom"] },
  { nodeId: "node-hospital", keywords: ["hospital", "clinic", "medical", "health"] },
  { nodeId: "node-library", keywords: ["library", "central library"] },
  { nodeId: "node-hostel-12", keywords: ["hostel", "hostel 12", "hostel 15", "dorm"] },
  { nodeId: "node-powai-lake-path", keywords: ["lake", "lakefront", "powai lake", "trailhead"] },
  { nodeId: "node-market-gate", keywords: ["market", "market gate", "powai market"] },
  { nodeId: "node-convocation-plaza", keywords: ["convocation", "convo", "plaza"] },
  { nodeId: "node-sac-corner", keywords: ["sac", "student activity"] },
  { nodeId: "node-ypoint-ramp", keywords: ["y-point", "y point", "ypoint"] },
  { nodeId: "node-infinite-west", keywords: ["infinite west", "infinite corridor"] },
];

function detectProfile(text: string): MobilityProfileType {
  const lower = text.toLowerCase();
  if (lower.includes("power") || lower.includes("electric") || lower.includes("motorized")) {
    return "powered_wheelchair";
  }
  if (
    lower.includes("limited") ||
    lower.includes("elderly") ||
    lower.includes("senior") ||
    lower.includes("cane") ||
    lower.includes("walker") ||
    lower.includes("walking")
  ) {
    return "limited_mobility";
  }
  return "manual_wheelchair";
}

function detectNodesInMessage(text: string, nodes: GraphNode[]): {
  originId: string | null;
  destId: string | null;
} {
  const lower = text.toLowerCase();
  const matches: Array<{ nodeId: string; index: number }> = [];

  for (const entry of NODE_ALIASES) {
    for (const kw of entry.keywords) {
      const idx = lower.indexOf(kw);
      if (idx !== -1 && nodes.some((n) => n.nodeId === entry.nodeId)) {
        matches.push({ nodeId: entry.nodeId, index: idx });
        break;
      }
    }
  }

  matches.sort((a, b) => a.index - b.index);
  const uniqueIds = Array.from(new Set(matches.map((m) => m.nodeId)));

  if (uniqueIds.length >= 2) {
    return { originId: uniqueIds[0], destId: uniqueIds[1] };
  }
  if (uniqueIds.length === 1) {
    // If user said "take me to Hospital", default origin is Main Gate unless Hospital IS Main Gate
    const target = uniqueIds[0];
    const origin = target === "node-main-gate" ? "node-infinite-east" : "node-main-gate";
    return { originId: origin, destId: target };
  }
  return { originId: null, destId: null };
}

function detectBarrierCategory(text: string): BarrierCategory | null {
  const lower = text.toLowerCase();
  if (lower.includes("stair") || lower.includes("step")) return "stairs";
  if (lower.includes("kerb") || lower.includes("curb")) return "missing_kerb_ramp";
  if (lower.includes("broken") || lower.includes("crack") || lower.includes("pothole")) return "broken_pavement";
  if (lower.includes("narrow")) return "narrow_passage";
  if (lower.includes("steep") || lower.includes("slope")) return "steep_ramp";
  if (lower.includes("temp") || lower.includes("parked") || lower.includes("construction")) return "temporary_obstruction";
  if (lower.includes("block")) return "blocked_footpath";
  if (lower.includes("cross")) return "inaccessible_crossing";
  return null;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = AssistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a message or voice transcript." },
      { status: 400 }
    );
  }

  const text = parsed.data.message;
  const lower = text.toLowerCase();
  const db = readDb();

  // 1. Direct DOM scroll controls
  if (lower.includes("scroll down") || lower.includes("page down")) {
    return NextResponse.json({
      reply: "Scrolling down.",
      action: { type: "DOM_SCROLL", direction: "down" } satisfies CopilotAction,
    });
  }
  if (lower.includes("scroll up") || lower.includes("page up")) {
    return NextResponse.json({
      reply: "Scrolling up.",
      action: { type: "DOM_SCROLL", direction: "up" } satisfies CopilotAction,
    });
  }
  if (lower.includes("back to top") || lower.includes("go to top")) {
    return NextResponse.json({
      reply: "Returning to the top of the page.",
      action: { type: "DOM_SCROLL", direction: "top" } satisfies CopilotAction,
    });
  }

  // 2. Routing command detection ("route", "take me", "navigate to", "go to hospital", "find path")
  const { originId, destId } = detectNodesInMessage(text, db.nodes);
  const isRouteIntent =
    Boolean(destId) &&
    (lower.includes("route") ||
      lower.includes("take me") ||
      lower.includes("navigate") ||
      lower.includes("go to") ||
      lower.includes("from ") ||
      lower.includes("path to") ||
      lower.includes("way to") ||
      lower.includes("directions"));

  if (isRouteIntent && originId && destId) {
    const profileType = detectProfile(text);
    const result = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: originId,
      destinationNodeId: destId,
      profileType,
    });

    const url = `/navigate?origin=${encodeURIComponent(originId)}&dest=${encodeURIComponent(destId)}&profile=${encodeURIComponent(profileType)}`;
    const rec = result.recommendedRoute;
    const reply = rec
      ? `Opening PATH Navigate from ${result.originNode.label} to ${result.destinationNode.label} for ${profileType.replace("_", " ")}. Found a verified ${rec.totalDistanceMeters} meter step-free route (~${rec.estimatedDurationMinutes} min). ${
          result.disqualifiedShorterRoutes[0]
            ? `Bypassed a shorter ${result.disqualifiedShorterRoutes[0].totalDistanceMeters}m path with barriers.`
            : ""
        }`
      : `Opening PATH Navigate for ${result.originNode.label} to ${result.destinationNode.label}. ${result.primaryMessage}`;

    return NextResponse.json({
      reply,
      action: {
        type: "NAVIGATE",
        url,
        label: "Open Route on Map",
      } satisfies CopilotAction,
    });
  }

  // 3. Report barrier intent
  if (
    lower.includes("report") ||
    lower.includes("upload photo") ||
    lower.includes("add photo") ||
    lower.includes("paste photo") ||
    lower.includes("obstacle")
  ) {
    const cat = detectBarrierCategory(text);
    const url = cat ? `/report?category=${cat}` : "/report";
    return NextResponse.json({
      reply:
        "Opening PATH Vision reporting. You can paste a photograph directly with Command+V or Control+V, drop an image, or use your camera.",
      action: {
        type: "NAVIGATE",
        url,
        label: "Open Report & Photo Capture",
      } satisfies CopilotAction,
    });
  }

  // 4. Page navigation intents across all pages
  const pageIntents: Array<{ keywords: string[]; url: string; reply: string; label: string }> = [
    {
      keywords: ["stories", "people", "who uses", "real life", "impact", "case stud"],
      url: "/stories",
      reply: "Opening People & Real-Life Journeys to show how manual wheelchair, powered wheelchair, and elderly pedestrians use PATH.",
      label: "Open People & Journeys",
    },
    {
      keywords: ["vision hub", "ai vision", "vision studio", "computer vision"],
      url: "/vision",
      reply: "Opening PATH Vision Hub where you can test street photo analysis, paste images, and inspect visual triage questions.",
      label: "Open PATH Vision Hub",
    },
    {
      keywords: ["feature", "capabilit", "what does path do", "what can you do"],
      url: "/features",
      reply: "Opening PATH Capabilities & Engineering overview.",
      label: "Open Capabilities",
    },
    {
      keywords: ["evidence", "gallery", "photos", "pictures"],
      url: "/evidence",
      reply: "Opening the live Street Evidence Gallery showing uploaded photos and barrier moderation statuses.",
      label: "Open Evidence Gallery",
    },
    {
      keywords: ["survey", "audit", "measure"],
      url: "/survey",
      reply: "Opening the Guided Field Accessibility Survey.",
      label: "Open Field Survey",
    },
    {
      keywords: ["city intelligence", "admin", "dashboard", "moderation", "interventions"],
      url: "/city",
      reply: "Opening PATH City Intelligence. Administrator sign-in is enforced automatically if not yet authenticated.",
      label: "Open City Intelligence",
    },
    {
      keywords: ["profile", "threshold", "width", "incline", "wheelchair setting"],
      url: "/profile",
      reply: "Opening Mobility Profile preferences where you can customize width, gradient, and surface thresholds.",
      label: "Open Mobility Profile",
    },
    {
      keywords: ["setting", "accessibility preference", "reset"],
      url: "/settings",
      reply: "Opening Settings & Accessibility Preferences.",
      label: "Open Settings",
    },
    {
      keywords: ["privacy", "security", "data"],
      url: "/privacy",
      reply: "Opening PATH Privacy & Data Practices.",
      label: "Open Privacy",
    },
    {
      keywords: ["how it works", "algorithm", "explain", "continuity engine"],
      url: "/how-it-works",
      reply: "Opening How PATH Works to explain hard-constraint continuity routing and evidence verification.",
      label: "Open How It Works",
    },
    {
      keywords: ["about", "mission", "iit bombay"],
      url: "/about",
      reply: "Opening About PATH.",
      label: "Open About",
    },
    {
      keywords: ["navigate", "map", "directions", "find route"],
      url: "/navigate",
      reply: "Opening PATH Navigate interactive pedestrian map.",
      label: "Open Map",
    },
    {
      keywords: ["home", "landing", "start page"],
      url: "/",
      reply: "Returning to the PATH home page.",
      label: "Go Home",
    },
  ];

  for (const intent of pageIntents) {
    if (intent.keywords.some((kw) => lower.includes(kw))) {
      return NextResponse.json({
        reply: intent.reply,
        action: {
          type: "NAVIGATE",
          url: intent.url,
          label: intent.label,
        } satisfies CopilotAction,
      });
    }
  }

  // 5. Live Network Intelligence Q&A
  if (
    lower.includes("barrier") ||
    lower.includes("blocked") ||
    lower.includes("bottleneck") ||
    lower.includes("status") ||
    lower.includes("summary")
  ) {
    const net = analyzeNetworkBottlenecks(db.nodes, db.segments, "manual_wheelchair");
    const barriers = db.segments.filter(
      (s) =>
        s.verificationStatus === "VERIFIED_BARRIER" ||
        s.verificationStatus === "TEMPORARILY_BLOCKED"
    );
    const bridgeNames = net.criticalBridges.map((b) => b.segmentName).join(", ");
    return NextResponse.json({
      reply: `Currently monitoring ${net.totalSegments} pedestrian corridors (${net.verifiedCoveragePct}% verified accessible). Active barriers: ${barriers.map((b) => b.name).join("; ") || "None"}. Critical single-link bottlenecks: ${bridgeNames || "None"}. Say "Open Navigate" or "Route from Main Gate to LHC" to inspect them on the map.`,
      action: { type: "NONE" } satisfies CopilotAction,
    });
  }

  // 6. Helpful fallback
  return NextResponse.json({
    reply:
      'I can control the entire PATH website by voice or text. Try saying: "Take me from Main Gate to Lecture Hall Complex", "Route to Hospital for powered wheelchair", "Open report page", "Show people stories", "Open evidence gallery", or "What barriers exist?".',
    action: { type: "NONE" } satisfies CopilotAction,
  });
}
