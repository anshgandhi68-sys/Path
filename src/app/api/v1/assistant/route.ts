import { NextResponse } from "next/server";
import { z } from "zod";
import { readDb } from "@/lib/storage/repository";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import { analyzeNetworkBottlenecks } from "@/lib/intelligence/city-intelligence";
import { DEFAULT_PROFILES } from "@/lib/geospatial/profiles";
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
  | { type: "DOWNLOAD_ROUTE"; format: "geojson" | "guide" }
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
  { nodeId: "node-hospital", keywords: ["iitb hospital", "campus hospital", "clinic", "medical"] },
  { nodeId: "node-library", keywords: ["library", "central library"] },
  { nodeId: "node-hostel-12", keywords: ["hostel", "hostel 12", "hostel 15", "dorm"] },
  { nodeId: "node-powai-lake-path", keywords: ["lake", "lakefront", "powai lake", "trailhead"] },
  { nodeId: "node-market-gate", keywords: ["market gate", "powai market"] },
  { nodeId: "node-convocation-plaza", keywords: ["convocation", "convo", "plaza"] },
  { nodeId: "node-sac-corner", keywords: ["sac", "student activity"] },
  { nodeId: "node-ypoint-ramp", keywords: ["y-point", "y point", "ypoint"] },
  { nodeId: "node-infinite-west", keywords: ["infinite west", "infinite corridor"] },
  { nodeId: "blr-majestic", keywords: ["majestic", "kempegowda", "bangalore railway", "ksr"] },
  { nodeId: "blr-st-marthas", keywords: ["st martha", "st. martha", "martha hospital", "martha"] },
  { nodeId: "blr-cubbon-metro", keywords: ["cubbon", "cubbon park", "cubbon metro"] },
  { nodeId: "blr-vidhana", keywords: ["vidhana", "soudha", "queen circle", "queens circle"] },
  { nodeId: "blr-church-east", keywords: ["mg road", "church street", "mahatma gandhi road"] },
  { nodeId: "blr-brigade", keywords: ["brigade", "brigade road"] },
  { nodeId: "blr-indiranagar-metro", keywords: ["indiranagar metro"] },
  { nodeId: "blr-indiranagar-100ft", keywords: ["indiranagar", "100 feet", "100ft", "12th main"] },
];

function normalizeFuzzyGreeting(lower: string): boolean {
  const cleaned = lower.replace(/[^a-z\s]/g, "").trim();
  if (!cleaned) return false;
  if (
    /^h+e+l+o+/.test(cleaned) ||
    /^h+i+y*$/.test(cleaned) ||
    /^h+e+y+$/.test(cleaned) ||
    /^(namaste|hola|good morning|good afternoon|good evening|whats up|sup)/.test(
      cleaned
    )
  ) {
    return true;
  }
  return false;
}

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

  // 1. Conversational greetings (including "heello", "hii", etc.) & Call Control
  if (normalizeFuzzyGreeting(lower)) {
    return NextResponse.json({
      reply:
        'Hello! I am your private PATH Voice Copilot. I know all 28 junctions and 36 corridors across Bengaluru and Mumbai. Say things like "Take me from Majestic to Church Street", "Route to Lecture Hall Complex", "Download route GeoJSON", "Open Vision Studio", or ask me about any street or profile.',
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("how are you") || lower.includes("who are you") || lower.includes("what is path")) {
    return NextResponse.json({
      reply:
        "I am PATH Copilot — your hands-free accessibility assistant. PATH (The Journey Continuity Engine) evaluates entire pedestrian journeys end-to-end across Bengaluru and Mumbai so one unavoidable stair or missing kerb ramp never gets averaged away.",
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("help") || lower.includes("what can you do") || lower.includes("commands")) {
    return NextResponse.json({
      reply:
        'You can say: "Switch to Bangalore", "Route from Majestic to Church Street", "Route from Main Gate to Lecture Hall Complex", "Switch to powered wheelchair", "Download GeoJSON", "Download offline guide", "Open report page", "Show people stories", "What is the manual wheelchair width limit?", or "What barriers exist?".',
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("thank") || lower.includes("awesome") || lower.includes("good job")) {
    return NextResponse.json({
      reply: "Always happy to help! Tell me your next destination or command anytime.",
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
    const act: CopilotAction = { type: "END_CALL" };
    return NextResponse.json({
      reply: "Ending voice call mode. Tap Voice Call anytime to reconnect.",
      action: act,
      actions: [act],
    });
  }

  // 2. City switching ("switch to bangalore", "show bengaluru", "switch to mumbai")
  if (
    (lower.includes("bangalore") || lower.includes("bengaluru")) &&
    !lower.includes("majestic") &&
    !lower.includes("church") &&
    !lower.includes("cubbon") &&
    !lower.includes("indiranagar") &&
    !lower.includes("brigade") &&
    !lower.includes("tell me")
  ) {
    const nav: CopilotAction = {
      type: "NAVIGATE",
      url: "/navigate?city=bengaluru&origin=blr-majestic&dest=blr-church-east",
      label: "Open Bengaluru Network",
    };
    const setAct: CopilotAction = {
      type: "SET_ROUTE",
      originNodeId: "blr-majestic",
      destinationNodeId: "blr-church-east",
    };
    return NextResponse.json({
      reply:
        "Switching to the Bengaluru accessibility network (Majestic, Cubbon Park, Church Street, MG Road, Brigade Road, Indiranagar).",
      action: nav,
      actions: currentPath.startsWith("/navigate") ? [setAct] : [nav, setAct],
    });
  }

  if (
    (lower.includes("mumbai") || lower.includes("powai") || lower.includes("iit")) &&
    !lower.includes("main gate") &&
    !lower.includes("hospital") &&
    !lower.includes("library") &&
    !lower.includes("tell me")
  ) {
    const nav: CopilotAction = {
      type: "NAVIGATE",
      url: "/navigate?city=mumbai&origin=node-main-gate&dest=node-infinite-east",
      label: "Open Mumbai Powai Network",
    };
    const setAct: CopilotAction = {
      type: "SET_ROUTE",
      originNodeId: "node-main-gate",
      destinationNodeId: "node-infinite-east",
    };
    return NextResponse.json({
      reply: "Switching to the Mumbai IIT Bombay Powai accessibility network.",
      action: nav,
      actions: currentPath.startsWith("/navigate") ? [setAct] : [nav, setAct],
    });
  }

  // 3. Downloads by voice ("download geojson", "download offline guide", "export route")
  if (lower.includes("download") || lower.includes("export")) {
    const format = lower.includes("guide") || lower.includes("text") || lower.includes("brief")
      ? "guide"
      : "geojson";
    const act: CopilotAction = { type: "DOWNLOAD_ROUTE", format };
    return NextResponse.json({
      reply:
        format === "guide"
          ? "Downloading your offline turn-by-turn accessible route guide (.txt)."
          : "Downloading your active route as GeoJSON.",
      action: act,
      actions: [act],
    });
  }

  // 4. Read page / summarize
  if (
    lower.includes("read this") ||
    lower.includes("read page") ||
    lower.includes("read route") ||
    lower.includes("summarize")
  ) {
    const summary =
      parsed.data.pageContext?.activeRouteSummary ||
      `You are on ${currentPath}. PATH is monitoring ${db.segments.length} pedestrian corridors across Bengaluru and Mumbai.`;
    const act: CopilotAction = { type: "READ_PAGE" };
    return NextResponse.json({ reply: summary, action: act, actions: [act] });
  }

  // 5. Scroll controls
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

  // 6. Map/table & layer toggles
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
      reply: "Showing the interactive street map.",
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

  // 7. Knowledge Base Q&A: Mobility Profiles, CPWD Thresholds, AWS, Privacy, Photo Paste, Admin Login
  if (
    (lower.includes("width") || lower.includes("incline") || lower.includes("slope") || lower.includes("gradient") || lower.includes("cpwd") || lower.includes("threshold")) &&
    !lower.includes("open profile")
  ) {
    const m = DEFAULT_PROFILES.manual_wheelchair.configurableConstraints;
    const p = DEFAULT_PROFILES.powered_wheelchair.configurableConstraints;
    const l = DEFAULT_PROFILES.limited_mobility.configurableConstraints;
    return NextResponse.json({
      reply: `Based on CPWD 2021 Universal Accessibility Guidelines: Manual Wheelchair defaults to >= ${m.minWidthMeters}m width & <= ${m.maxInclinePct}% slope (no stairs); Powered Wheelchair defaults to >= ${p.minWidthMeters}m width & <= ${p.maxInclinePct}% slope; Limited Mobility defaults to <= ${l.maxInclinePct}% slope & ${l.maxAcceptableWalkingMeters}m preferred distance. All thresholds are customizable on the Profile page.`,
      action: { type: "NAVIGATE", url: "/profile", label: "Customize Profile Thresholds" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("aws") || lower.includes("cloud") || lower.includes("architecture") || lower.includes("database") || lower.includes("bedrock")) {
    return NextResponse.json({
      reply:
        "PATH is designed for AWS ap-south-1 (Mumbai) using Amplify Hosting, API Gateway, Lambda, on-demand DynamoDB, private S3 with BlockPublicAccess, Cognito RBAC, and Amazon Bedrock multimodal visual triage with honest manual fallback.",
      action: { type: "NAVIGATE", url: "/features", label: "View Capabilities" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("passcode") || lower.includes("admin login") || lower.includes("how to sign in")) {
    return NextResponse.json({
      reply:
        'For hackathon evaluation, open /login and sign in as City Intelligence Administrator using passcode "raahi-city-2026" (or Moderator "raahi-mod-2026").',
      action: { type: "NAVIGATE", url: "/login", label: "Open Sign In" } satisfies CopilotAction,
      actions: [{ type: "NAVIGATE", url: "/login", label: "Open Sign In" }],
    });
  }

  if (lower.includes("paste") && !lower.includes("open")) {
    return NextResponse.json({
      reply:
        "On Report, Vision Studio, or any Segment page, press Command+V (Mac) or Control+V (Windows) to paste an image directly from your clipboard, or drag and drop any JPEG, PNG, or WebP file.",
      action: { type: "NAVIGATE", url: "/vision", label: "Open Vision Studio" } satisfies CopilotAction,
      actions: [],
    });
  }

  // 8. Segment-specific & Landmark Knowledge Q&A ("tell me about Church Street", "is 100ft road accessible?", "status of Y-Point")
  if (
    lower.includes("tell me about") ||
    lower.includes("how is") ||
    lower.includes("is ") ||
    lower.includes("status of") ||
    lower.includes("info on") ||
    lower.includes("details about")
  ) {
    let bestSeg = null as (typeof db.segments)[number] | null;
    let bestScore = 0;
    for (const seg of db.segments) {
      const segLower = seg.name.toLowerCase();
      const segWords = segLower
        .split(/\s+/)
        .filter((w) => w.length > 3 && !["road", "path", "link", "ramp"].includes(w));
      const matchedWords = segWords.filter((w) => lower.includes(w));
      const score = matchedWords.length;
      if (score > 0) {
        const firstIdx = Math.min(...matchedWords.map((w) => segLower.indexOf(w)));
        const weightedScore = score + 1 / (1 + Math.max(0, firstIdx)) + (segWords.length > 0 ? score / segWords.length : 0);
        if (weightedScore > bestScore) {
          bestScore = weightedScore;
          bestSeg = seg;
        }
      }
    }
    const matchedSeg = bestScore > 0 ? bestSeg : null;
    if (matchedSeg) {
      return NextResponse.json({
        reply: `${matchedSeg.name} (${matchedSeg.city === "bengaluru" ? "Bengaluru" : "Mumbai Powai"}) is ${matchedSeg.verificationStatus.replace(/_/g, " ")}. Length: ${matchedSeg.segmentLength}m, Width: ${
          matchedSeg.measuredWidth !== null ? `${matchedSeg.measuredWidth}m` : "UNKNOWN"
        }, Incline: ${
          matchedSeg.measuredIncline !== null ? `${matchedSeg.measuredIncline}%` : "UNKNOWN"
        }, Surface: ${matchedSeg.surface}. ${matchedSeg.notes}`,
        action: {
          type: "NAVIGATE",
          url: `/navigate/segment/${matchedSeg.segmentId}`,
          label: `Inspect ${matchedSeg.name}`,
        } satisfies CopilotAction,
        actions: [],
      });
    }
  }

  // 9. Switch mobility profile directly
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

  // 10. Routing command detection across both Bengaluru & Mumbai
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
      lower.includes("library") ||
      lower.includes("church") ||
      lower.includes("majestic") ||
      lower.includes("indiranagar") ||
      lower.includes("cubbon") ||
      lower.includes("brigade"));

  if (isRouteIntent && originId && destId) {
    const profileType = detectedProfile ?? "manual_wheelchair";
    const result = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: originId,
      destinationNodeId: destId,
      profileType,
    });

    const cityParam = originId.startsWith("blr-") ? "bengaluru" : "mumbai";
    const url = `/navigate?city=${cityParam}&origin=${encodeURIComponent(originId)}&dest=${encodeURIComponent(destId)}&profile=${encodeURIComponent(profileType)}`;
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

  // 11. Voice Report Dictation / Barrier Reporting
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
        ? "Filled your report details on PATH Vision. You can paste a photo with Command+V or click Submit."
        : "Opening PATH Vision reporting. You can paste a photo with Command+V, drop an image, or dictate the barrier description.",
      action: navAction,
      actions,
    });
  }

  // 12. Click any button/link by spoken label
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

  // 13. Page navigation intents
  const pageIntents: Array<{ keywords: string[]; url: string; reply: string; label: string }> = [
    {
      keywords: ["stories", "people", "who uses", "real life", "impact", "case stud", "journeys"],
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
      keywords: ["feature", "capabilit", "what does path do"],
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
      keywords: ["profile", "threshold"],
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
      keywords: ["about", "mission"],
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

  // 14. Live Network Intelligence Q&A across BOTH Bengaluru & Mumbai
  if (
    lower.includes("barrier") ||
    lower.includes("blocked") ||
    lower.includes("status") ||
    lower.includes("summary") ||
    lower.includes("network") ||
    lower.includes("list") ||
    lower.includes("all routes")
  ) {
    const net = analyzeNetworkBottlenecks(db.nodes, db.segments, "manual_wheelchair");
    const barriers = db.segments.filter(
      (s) =>
        s.verificationStatus === "VERIFIED_BARRIER" ||
        s.verificationStatus === "TEMPORARILY_BLOCKED"
    );
    const bridgeNames = net.criticalBridges.map((b) => b.segmentName).join(", ");
    return NextResponse.json({
      reply: `PATH monitors ${db.nodes.length} junctions and ${net.totalSegments} corridors across Bengaluru & Mumbai (${net.verifiedCoveragePct}% verified accessible). Active barriers: ${barriers.map((b) => b.name).join("; ")}. Critical bottlenecks: ${bridgeNames || "None"}.`,
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  // 15. Smart Fallback with concrete real-data guidance
  return NextResponse.json({
    reply: `I heard "${text}". I'm connected to the full Bengaluru & Mumbai PATH dataset (28 nodes, 36 corridors). Try: "Route from Majestic to Church Street", "Route from Main Gate to Lecture Hall Complex", "Tell me about Church Street", "Download GeoJSON", or "Open Vision Studio".`,
    action: { type: "NONE" } satisfies CopilotAction,
    actions: [],
  });
}
