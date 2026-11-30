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
  message: z.string().trim().min(1).max(800),
  currentPath: z.string().max(200).optional(),
  pageContext: z
    .object({
      title: z.string().optional(),
      activeRouteSummary: z.string().optional(),
    })
    .optional(),
});

export type CopilotAction =
  | { type: "NAVIGATE"; url: string; label: string }
  | { type: "DOM_SCROLL"; direction: "down" | "up" | "top" | "bottom" }
  | {
      type: "SET_ROUTE";
      originNodeId?: string;
      destinationNodeId?: string;
      profileType?: MobilityProfileType;
    }
  | { type: "MAP_MODE"; mode: "map" | "table" }
  | { type: "TOGGLE_LAYER"; layer: "barriers" | "unknown"; visible?: boolean }
  | {
      type: "FILL_REPORT";
      category?: BarrierCategory;
      description?: string;
      segmentId?: string;
      isTemporary?: boolean;
    }
  | {
      type: "UPDATE_PROFILE_SETTING";
      minWidthMeters?: number;
      maxInclinePct?: number;
    }
  | { type: "CLICK_TEXT"; targetText: string }
  | { type: "READ_PAGE" }
  | { type: "END_CALL" }
  | { type: "NONE" };

const NODE_ALIASES: Array<{ nodeId: string; keywords: string[] }> = [
  { nodeId: "node-main-gate", keywords: ["main gate", "bus stop", "entrance", "gate"] },
  { nodeId: "node-infinite-east", keywords: ["lecture hall", "lhc", "infinite east", "classroom"] },
  { nodeId: "node-hospital", keywords: ["iitb hospital", "campus hospital", "clinic", "medical", "health"] },
  { nodeId: "node-library", keywords: ["library", "central library"] },
  { nodeId: "node-hostel-12", keywords: ["hostel", "hostel 12", "hostel 15", "dorm"] },
  { nodeId: "node-powai-lake-path", keywords: ["lake", "lakefront", "powai lake", "trailhead"] },
  { nodeId: "node-market-gate", keywords: ["market gate", "powai market"] },
  { nodeId: "node-convocation-plaza", keywords: ["convocation", "convo", "plaza"] },
  { nodeId: "node-sac-corner", keywords: ["sac", "student activity"] },
  { nodeId: "node-ypoint-ramp", keywords: ["y-point", "y point", "ypoint"] },
  { nodeId: "node-infinite-west", keywords: ["infinite west", "infinite corridor"] },
  // Bengaluru / Bangalore aliases
  { nodeId: "blr-majestic", keywords: ["majestic", "kempegowda", "bangalore railway", "ksr"] },
  { nodeId: "blr-st-marthas", keywords: ["st martha", "st. martha", "martha hospital"] },
  { nodeId: "blr-cubbon-metro", keywords: ["cubbon", "cubbon park", "cubbon metro"] },
  { nodeId: "blr-vidhana", keywords: ["vidhana", "soudha", "queen circle", "queens circle"] },
  { nodeId: "blr-church-east", keywords: ["mg road", "church street", "mahatma gandhi road"] },
  { nodeId: "blr-brigade", keywords: ["brigade", "brigade road"] },
  { nodeId: "blr-indiranagar-metro", keywords: ["indiranagar metro"] },
  { nodeId: "blr-indiranagar-100ft", keywords: ["indiranagar", "100 feet", "100ft", "bangalore", "bengaluru"] },
];

function detectProfile(text: string): MobilityProfileType | undefined {
  const lower = text.toLowerCase();
  if (lower.includes("power") || lower.includes("electric") || lower.includes("motorized")) {
    return "powered_wheelchair";
  }
  if (
    lower.includes("limited") ||
    lower.includes("elderly") ||
    lower.includes("senior") ||
    lower.includes("cane") ||
    lower.includes("walker")
  ) {
    return "limited_mobility";
  }
  if (lower.includes("manual") || lower.includes("wheelchair")) {
    return "manual_wheelchair";
  }
  return undefined;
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
    const target = uniqueIds[0];
    if (target.startsWith("blr-")) {
      const origin = target === "blr-majestic" ? "blr-church-east" : "blr-majestic";
      return { originId: origin, destId: target };
    }
    const origin = target === "node-main-gate" ? "node-infinite-east" : "node-main-gate";
    return { originId: origin, destId: target };
  }
  return { originId: null, destId: null };
}

function detectBarrierCategory(text: string): BarrierCategory | undefined {
  const lower = text.toLowerCase();
  if (lower.includes("stair") || lower.includes("step")) return "stairs";
  if (lower.includes("kerb") || lower.includes("curb")) return "missing_kerb_ramp";
  if (lower.includes("broken") || lower.includes("crack") || lower.includes("pothole")) return "broken_pavement";
  if (lower.includes("narrow")) return "narrow_passage";
  if (lower.includes("steep") || lower.includes("slope")) return "steep_ramp";
  if (lower.includes("temp") || lower.includes("parked") || lower.includes("construction")) return "temporary_obstruction";
  if (lower.includes("block")) return "blocked_footpath";
  if (lower.includes("cross")) return "inaccessible_crossing";
  return undefined;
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
      { error: "Please speak or type a command." },
      { status: 400 }
    );
  }

  const text = parsed.data.message;
  const lower = text.toLowerCase().trim();
  const currentPath = parsed.data.currentPath || "/";
  const db = readDb();

  // 1. Conversational greetings & call control ("hello", "hi", "end call", "thank you")
  if (/^(hello|hi|hey|namaste|good morning|good afternoon|good evening|hello path|hi path)[!.?\s]*$/i.test(lower)) {
    const reply =
      "Hello! I am your live PATH Voice Copilot. Tell me anywhere you want to go, ask me to open any page, report a barrier, switch wheelchair profiles, or click any button on the website.";
    return NextResponse.json({
      reply,
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("how are you") || lower.includes("who are you")) {
    const reply =
      "I am PATH Copilot, your private hands-free assistant built directly into this website. I can calculate step-free routes, inspect live barriers, open any section, and help you report obstacles just by speaking.";
    return NextResponse.json({
      reply,
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("thank") || lower.includes("awesome") || lower.includes("nice")) {
    return NextResponse.json({
      reply: "You are welcome! Just say a command anytime while we stay connected.",
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (
    lower.includes("end call") ||
    lower.includes("hang up") ||
    lower.includes("stop listening") ||
    lower.includes("goodbye") ||
    lower === "bye"
  ) {
    return NextResponse.json({
      reply: "Ending voice call mode. Tap the microphone whenever you need me again.",
      action: { type: "END_CALL" } satisfies CopilotAction,
      actions: [{ type: "END_CALL" } satisfies CopilotAction],
    });
  }

  // 2. Read / summarize current page or active route
  if (
    lower.includes("read this") ||
    lower.includes("read page") ||
    lower.includes("read route") ||
    lower.includes("summarize")
  ) {
    const summary =
      parsed.data.pageContext?.activeRouteSummary ||
      `You are currently on ${currentPath}. Say "Route to Campus Hospital" or "Open Evidence Gallery" to control the site.`;
    return NextResponse.json({
      reply: summary,
      action: { type: "READ_PAGE" } satisfies CopilotAction,
      actions: [{ type: "READ_PAGE" } satisfies CopilotAction],
    });
  }

  // 3. Direct DOM scroll controls
  if (lower.includes("scroll down") || lower.includes("page down") || lower.includes("go down")) {
    const act: CopilotAction = { type: "DOM_SCROLL", direction: "down" };
    return NextResponse.json({ reply: "Scrolling down.", action: act, actions: [act] });
  }
  if (lower.includes("scroll up") || lower.includes("page up") || lower.includes("go up")) {
    const act: CopilotAction = { type: "DOM_SCROLL", direction: "up" };
    return NextResponse.json({ reply: "Scrolling up.", action: act, actions: [act] });
  }
  if (lower.includes("back to top") || lower.includes("go to top") || lower.includes("scroll top")) {
    const act: CopilotAction = { type: "DOM_SCROLL", direction: "top" };
    return NextResponse.json({ reply: "Scrolling to the top.", action: act, actions: [act] });
  }
  if (lower.includes("scroll to bottom") || lower.includes("go to bottom") || lower.includes("footer")) {
    const act: CopilotAction = { type: "DOM_SCROLL", direction: "bottom" };
    return NextResponse.json({ reply: "Scrolling to the bottom.", action: act, actions: [act] });
  }

  // 4. Map / Table view & layer toggles
  if (lower.includes("text list") || lower.includes("table view") || lower.includes("accessible list")) {
    const act: CopilotAction = { type: "MAP_MODE", mode: "table" };
    const actions: CopilotAction[] = currentPath.startsWith("/navigate")
      ? [act]
      : [{ type: "NAVIGATE", url: "/navigate", label: "Open Navigate" }, act];
    return NextResponse.json({
      reply: "Switching to the accessible text segment list.",
      action: actions[0],
      actions,
    });
  }
  if (lower.includes("map view") || lower.includes("show map")) {
    const act: CopilotAction = { type: "MAP_MODE", mode: "map" };
    const actions: CopilotAction[] = currentPath.startsWith("/navigate")
      ? [act]
      : [{ type: "NAVIGATE", url: "/navigate", label: "Open Map" }, act];
    return NextResponse.json({
      reply: "Showing the interactive MapLibre street map.",
      action: actions[0],
      actions,
    });
  }
  if (lower.includes("hide barrier") || lower.includes("hide unknown") || lower.includes("show barrier") || lower.includes("show unknown")) {
    const layer = lower.includes("unknown") ? "unknown" : "barriers";
    const visible = lower.includes("show");
    const act: CopilotAction = { type: "TOGGLE_LAYER", layer, visible };
    return NextResponse.json({
      reply: `${visible ? "Showing" : "Hiding"} ${layer} layer on the map.`,
      action: act,
      actions: [act],
    });
  }

  // 5. Switch mobility profile directly (even without saying destination)
  const detectedProfile = detectProfile(text);
  const { originId, destId } = detectNodesInMessage(text, db.nodes);

  if (
    detectedProfile &&
    !destId &&
    (lower.includes("switch") || lower.includes("change") || lower.includes("use ") || lower.includes("select") || lower.includes("profile"))
  ) {
    const setAct: CopilotAction = {
      type: "SET_ROUTE",
      profileType: detectedProfile,
    };
    const actions: CopilotAction[] = currentPath.startsWith("/navigate")
      ? [setAct]
      : [
          {
            type: "NAVIGATE",
            url: `/navigate?profile=${detectedProfile}`,
            label: "Open Navigate with Profile",
          },
          setAct,
        ];
    return NextResponse.json({
      reply: `Switched mobility profile to ${detectedProfile.replace("_", " ")} and recalculating.`,
      action: actions[0],
      actions,
    });
  }

  // 6. Routing command detection ("route", "take me", "navigate to", "go to hospital", etc.)
  const isRouteIntent =
    Boolean(destId) &&
    (lower.includes("route") ||
      lower.includes("take me") ||
      lower.includes("navigate") ||
      lower.includes("go to") ||
      lower.includes("from ") ||
      lower.includes("path to") ||
      lower.includes("way to") ||
      lower.includes("directions") ||
      lower.includes("reach") ||
      lower.includes("hospital") ||
      lower.includes("lecture hall") ||
      lower.includes("library"));

  if (isRouteIntent && originId && destId) {
    const profileType = detectedProfile ?? "manual_wheelchair";
    const result = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: originId,
      destinationNodeId: destId,
      profileType,
    });

    const url = `/navigate?origin=${encodeURIComponent(originId)}&dest=${encodeURIComponent(destId)}&profile=${encodeURIComponent(profileType)}`;
    const navAction: CopilotAction = {
      type: "NAVIGATE",
      url,
      label: "Open Route on Map",
    };
    const setAction: CopilotAction = {
      type: "SET_ROUTE",
      originNodeId: originId,
      destinationNodeId: destId,
      profileType,
    };

    const rec = result.recommendedRoute;
    const reply = rec
      ? `Routing from ${result.originNode.label} to ${result.destinationNode.label} for ${profileType.replace("_", " ")}. Found a verified ${rec.totalDistanceMeters} meter step-free route (~${rec.estimatedDurationMinutes} min). ${
          result.disqualifiedShorterRoutes[0]
            ? `Bypassed a shorter ${result.disqualifiedShorterRoutes[0].totalDistanceMeters} meter path with barriers.`
            : ""
        }`
      : `Checked route from ${result.originNode.label} to ${result.destinationNode.label}. ${result.primaryMessage}`;

    return NextResponse.json({
      reply,
      action: navAction,
      actions: [navAction, setAction],
    });
  }

  // 7. Voice Report Dictation / Barrier Reporting
  if (
    lower.includes("report") ||
    lower.includes("upload photo") ||
    lower.includes("add photo") ||
    lower.includes("paste photo") ||
    lower.includes("obstacle") ||
    lower.includes("write description") ||
    lower.includes("broken pavement")
  ) {
    const cat = detectBarrierCategory(text);
    const descMatch = text.match(/(?:description|saying|note|that)\s+(.+)/i);
    const description = descMatch?.[1]?.trim();
    const url = cat ? `/report?category=${cat}` : "/report";
    const navAction: CopilotAction = {
      type: "NAVIGATE",
      url,
      label: "Open Report & Photo Capture",
    };
    const fillAction: CopilotAction = {
      type: "FILL_REPORT",
      category: cat,
      description,
      isTemporary: lower.includes("temporary"),
    };
    const actions: CopilotAction[] = currentPath.startsWith("/report")
      ? [fillAction]
      : [navAction, fillAction];

    return NextResponse.json({
      reply: description
        ? `Filled your report details on PATH Vision. You can paste a photo with Command+V or click Submit.`
        : "Opening PATH Vision reporting. You can paste a photo with Command+V, drop an image, or dictate the barrier description.",
      action: navAction,
      actions,
    });
  }

  // 8. Click any button/link by spoken label ("click ...", "press ...")
  const clickMatch = text.match(/^(?:click|press|tap|open button)\s+(.+)/i);
  if (clickMatch) {
    const targetText = clickMatch[1].trim();
    const act: CopilotAction = { type: "CLICK_TEXT", targetText };
    return NextResponse.json({
      reply: `Clicking "${targetText}".`,
      action: act,
      actions: [act],
    });
  }

  // 9. Page navigation intents across all pages
  const pageIntents: Array<{ keywords: string[]; url: string; reply: string; label: string }> = [
    {
      keywords: ["stories", "people", "who uses", "real life", "impact", "case stud"],
      url: "/stories",
      reply: "Opening People & Real-Life Journeys.",
      label: "Open People & Journeys",
    },
    {
      keywords: ["vision", "studio", "computer vision", "ai photo"],
      url: "/vision",
      reply: "Opening PATH Vision Studio.",
      label: "Open PATH Vision Studio",
    },
    {
      keywords: ["feature", "capabilit", "what does path do", "what can you do"],
      url: "/features",
      reply: "Opening PATH Capabilities & Features.",
      label: "Open Capabilities",
    },
    {
      keywords: ["evidence", "gallery", "photos", "pictures"],
      url: "/evidence",
      reply: "Opening the live Street Evidence Gallery.",
      label: "Open Evidence Gallery",
    },
    {
      keywords: ["survey", "audit", "measure"],
      url: "/survey",
      reply: "Opening the Guided Field Survey.",
      label: "Open Field Survey",
    },
    {
      keywords: ["city", "admin", "dashboard", "moderation", "interventions", "bottleneck"],
      url: "/city",
      reply: "Opening PATH City Intelligence.",
      label: "Open City Intelligence",
    },
    {
      keywords: ["profile", "threshold", "width", "incline"],
      url: "/profile",
      reply: "Opening Mobility Profile thresholds.",
      label: "Open Mobility Profile",
    },
    {
      keywords: ["setting", "reset"],
      url: "/settings",
      reply: "Opening Settings & Accessibility Preferences.",
      label: "Open Settings",
    },
    {
      keywords: ["privacy", "security", "data"],
      url: "/privacy",
      reply: "Opening Privacy & Data Practices.",
      label: "Open Privacy",
    },
    {
      keywords: ["how it works", "algorithm", "continuity engine"],
      url: "/how-it-works",
      reply: "Opening How PATH Works.",
      label: "Open How It Works",
    },
    {
      keywords: ["about", "mission", "iit bombay"],
      url: "/about",
      reply: "Opening About PATH.",
      label: "Open About",
    },
    {
      keywords: ["login", "sign in"],
      url: "/login",
      reply: "Opening Administrator & Contributor Sign In.",
      label: "Open Sign In",
    },
    {
      keywords: ["navigate", "map", "directions", "find route"],
      url: "/navigate",
      reply: "Opening PATH Navigate.",
      label: "Open Map",
    },
    {
      keywords: ["home", "landing", "main page"],
      url: "/",
      reply: "Returning to the PATH home page.",
      label: "Go Home",
    },
  ];

  for (const intent of pageIntents) {
    if (intent.keywords.some((kw) => lower.includes(kw))) {
      const navAction: CopilotAction = {
        type: "NAVIGATE",
        url: intent.url,
        label: intent.label,
      };
      return NextResponse.json({
        reply: intent.reply,
        action: navAction,
        actions: [navAction],
      });
    }
  }

  // 10. Live Network Intelligence Q&A
  if (
    lower.includes("barrier") ||
    lower.includes("blocked") ||
    lower.includes("status") ||
    lower.includes("summary") ||
    lower.includes("network")
  ) {
    const net = analyzeNetworkBottlenecks(db.nodes, db.segments, "manual_wheelchair");
    const barriers = db.segments.filter(
      (s) =>
        s.verificationStatus === "VERIFIED_BARRIER" ||
        s.verificationStatus === "TEMPORARILY_BLOCKED"
    );
    const bridgeNames = net.criticalBridges.map((b) => b.segmentName).join(", ");
    return NextResponse.json({
      reply: `Monitoring ${net.totalSegments} pedestrian corridors (${net.verifiedCoveragePct}% verified accessible). Active barriers: ${barriers.map((b) => b.name).join("; ") || "None"}. Critical single-link bottlenecks: ${bridgeNames || "None"}.`,
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  // 11. Smart Fallback — Try matching any clickable button/link on the site or give clear spoken options
  return NextResponse.json({
    reply: `I heard "${text}". I can navigate anywhere ("Open Stories", "Open Evidence", "Open City"), calculate routes ("Take me from Main Gate to Campus Hospital"), fill barrier reports, switch map/table view, or scroll. What would you like me to do?`,
    action: { type: "NONE" } satisfies CopilotAction,
    actions: [],
  });
}
