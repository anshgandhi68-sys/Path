import { NextResponse } from "next/server";
import { z } from "zod";
import { readDb } from "@/lib/storage/repository";
import { calculateContinuityRoutes } from "@/lib/routing/continuity-engine";
import { calculateCitywideRoute, type CityEndpoint } from "@/lib/routing/city-router";
import { analyzeNetworkBottlenecks } from "@/lib/intelligence/city-intelligence";
import { DEFAULT_PROFILES } from "@/lib/geospatial/profiles";
import {
  CITYWIDE_PLACES,
  METRO_BBOX,
  matchCityPlaces,
  type CityPlace,
} from "@/lib/geospatial/city-places";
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
  | {
      type: "SET_CITY_ROUTE";
      city: "bengaluru" | "mumbai";
      origin: CityEndpoint;
      destination: CityEndpoint;
      profileType?: MobilityProfileType;
    }
  | { type: "MAP_MODE"; mode: "map" | "table" }
  | { type: "TOGGLE_LAYER"; layer: "barriers" | "unknown"; visible?: boolean }
  | { type: "DOWNLOAD_ROUTE"; format: "geojson" | "guide" | "gpx" }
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
  { nodeId: "node-main-gate", keywords: ["main gate", "bus stop", "entrance"] },
  { nodeId: "node-infinite-east", keywords: ["lecture hall", "lhc", "infinite east", "classroom"] },
  { nodeId: "node-hospital", keywords: ["iitb hospital", "campus hospital", "clinic", "medical"] },
  { nodeId: "node-library", keywords: ["library", "central library"] },
  { nodeId: "node-hostel-12", keywords: ["hostel", "hostel 12", "hostel 15", "dorm"] },
  { nodeId: "node-powai-lake-path", keywords: ["lakefront", "powai lake", "trailhead"] },
  { nodeId: "node-market-gate", keywords: ["market gate", "powai market"] },
  { nodeId: "node-convocation-plaza", keywords: ["convocation", "convo"] },
  { nodeId: "node-sac-corner", keywords: ["sac", "student activity"] },
  { nodeId: "node-ypoint-ramp", keywords: ["y-point", "y point", "ypoint"] },
  { nodeId: "node-infinite-west", keywords: ["infinite west", "infinite corridor"] },
  { nodeId: "blr-majestic", keywords: ["majestic", "kempegowda bus", "bangalore railway", "ksr"] },
  { nodeId: "blr-st-marthas", keywords: ["st martha", "st. martha", "martha hospital"] },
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

function detectCityPlacesInMessage(text: string): {
  origin: CityPlace | null;
  dest: CityPlace | null;
} {
  const lower = text.toLowerCase();
  const hits: Array<{ place: CityPlace; index: number; len: number }> = [];

  for (const place of CITYWIDE_PLACES) {
    let bestIdx = -1;
    let bestLen = 0;
    for (const alias of place.aliases) {
      const idx = lower.indexOf(alias);
      if (idx !== -1 && alias.length > bestLen) {
        bestIdx = idx;
        bestLen = alias.length;
      }
    }
    if (bestIdx !== -1) {
      hits.push({ place, index: bestIdx, len: bestLen });
    }
  }

  hits.sort((a, b) => (a.index !== b.index ? a.index - b.index : b.len - a.len));
  const unique: CityPlace[] = [];
  for (const h of hits) {
    if (!unique.some((u) => u.placeId === h.place.placeId)) {
      unique.push(h.place);
    }
  }

  if (unique.length >= 2) {
    return { origin: unique[0], dest: unique[1] };
  }
  if (unique.length === 1) {
    const dest = unique[0];
    const defaultOrigin =
      dest.city === "bengaluru"
        ? CITYWIDE_PLACES.find((p) => p.placeId === "place-blr-majestic")!
        : CITYWIDE_PLACES.find((p) => p.placeId === "place-bom-csmt")!;
    return {
      origin: defaultOrigin.placeId === dest.placeId ? null : defaultOrigin,
      dest,
    };
  }
  return { origin: null, dest: null };
}

async function liveGeocodeIndianCity(
  phrase: string,
  preferredCity: "bengaluru" | "mumbai" | "all" = "all"
): Promise<CityPlace | null> {
  const q = phrase.trim();
  if (q.length < 3) return null;
  try {
    const citiesToCheck: Array<"bengaluru" | "mumbai"> =
      preferredCity === "all" ? ["bengaluru", "mumbai"] : [preferredCity];
    for (const cKey of citiesToCheck) {
      const box = METRO_BBOX[cKey];
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&bounded=1&viewbox=${box.minLng},${box.maxLat},${box.maxLng},${box.minLat}&q=${encodeURIComponent(
        `${q}, ${cKey === "bengaluru" ? "Bengaluru" : "Mumbai"}, India`
      )}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "PATH-Continuity-Engine/2.0" },
        signal: AbortSignal.timeout(2200),
      });
      if (!res.ok) continue;
      const arr = (await res.json()) as Array<{
        place_id: number;
        display_name: string;
        lon: string;
        lat: string;
      }>;
      if (arr[0]) {
        return {
          placeId: `osm-${arr[0].place_id}`,
          city: cKey,
          name: arr[0].display_name.split(",").slice(0, 2).join(",").trim(),
          zone: cKey === "bengaluru" ? "Bengaluru (Live OSM)" : "Mumbai (Live OSM)",
          category: "civic",
          coordinates: [Number(arr[0].lon), Number(arr[0].lat)],
          aliases: [q.toLowerCase()],
          accessibilityNote: "Live OpenStreetMap geocoded location across the full city network.",
        };
      }
    }
  } catch {
    return null;
  }
  return null;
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
        'Hello! I am your private PATH Voice Copilot. I know all 28 junctions and 36 corridors across Bengaluru and Mumbai plus 60+ citywide hubs. Say things like "Take me from Majestic to Church Street", "Route from Koramangala to Indiranagar", "Take me from Main Gate to Lecture Hall Complex", "Download route GeoJSON", "Who will see this website?", or ask about any street.',
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  // 2. Who will see / use this website? Target Users, Mission & Google Maps Comparison
  if (
    lower.includes("who will see") ||
    lower.includes("who uses") ||
    lower.includes("who is this for") ||
    lower.includes("target audience") ||
    lower.includes("target user") ||
    lower.includes("stakeholder") ||
    lower.includes("who benefits") ||
    lower.includes("who watches")
  ) {
    const nav: CopilotAction = {
      type: "NAVIGATE",
      url: "/stories",
      label: "View Who Uses PATH",
    };
    return NextResponse.json({
      reply:
        "PATH is built for six groups across India: (1) Manual & Powered Wheelchair riders verifying step-free continuity end-to-end, (2) Senior citizens & limited-mobility pedestrians needing low-slope footpaths, (3) Caregivers & parents with strollers, (4) Community auditors capturing live barrier photos, (5) Municipal & Metro planners at BBMP/BMRCL (Bengaluru) and BMC/MMRCL (Mumbai) fixing bottleneck links, and (6) Accessibility researchers & hackathon judges evaluating audited infrastructure.",
      action: nav,
      actions: [],
    });
  }

  if (
    lower.includes("google map") ||
    lower.includes("compare") ||
    lower.includes("difference") ||
    lower.includes("why path") ||
    lower.includes("rpwd") ||
    lower.includes("mission")
  ) {
    return NextResponse.json({
      reply:
        "Unlike standard maps that prioritize driving or fastest distance and average away obstacles, PATH combines live OpenStreetMap street geometry across ALL of Bengaluru and Mumbai with a zero-tolerance continuity check aligned with India's RPwD Act 2016 and CPWD 2021 guidelines: one unavoidable staircase or missing kerb ramp disqualifies the route, and unverified streets are disclosed honestly as Unknown rather than faking safety.",
      action: { type: "NAVIGATE", url: "/how-it-works", label: "Read Continuity Methodology" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("how are you") || lower.includes("who are you") || lower.includes("what is path")) {
    return NextResponse.json({
      reply:
        "I am PATH Copilot — your hands-free accessibility assistant. PATH (The Journey Continuity Engine) evaluates entire pedestrian journeys end-to-end across all of Bengaluru and Mumbai so one unavoidable stair or missing kerb ramp never gets averaged away.",
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("help") || lower.includes("what can you do") || lower.includes("commands")) {
    return NextResponse.json({
      reply:
        'You can ask me anything or control the website by voice: "Who will see this website?", "Route from Koramangala to Indiranagar", "Route from CSMT to Gateway of India", "Route from Majestic to Church Street", "Route from Main Gate to Lecture Hall Complex", "How is Whitefield?", "Download GeoJSON", "Download GPX", "Switch to powered wheelchair", or "Open Vision Studio".',
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("thank") || lower.includes("awesome") || lower.includes("good job")) {
    return NextResponse.json({
      reply: "Always happy to help! Tell me any destination in Bengaluru or Mumbai anytime.",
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

  // 3. Downloads by voice ("download geojson", "download gpx", "download offline guide", "export route")
  if (lower.includes("download") || lower.includes("export")) {
    const format = lower.includes("gpx")
      ? "gpx"
      : lower.includes("guide") || lower.includes("text") || lower.includes("brief")
      ? "guide"
      : "geojson";
    const act: CopilotAction = { type: "DOWNLOAD_ROUTE", format };
    return NextResponse.json({
      reply:
        format === "guide"
          ? "Downloading your offline turn-by-turn accessible route guide (.txt)."
          : format === "gpx"
          ? "Downloading your accessible route as GPX."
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
      `You are on ${currentPath}. PATH covers ${db.segments.length} audited corridors and ${CITYWIDE_PLACES.length}+ hubs across all of Bengaluru and Mumbai.`;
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
        "PATH runs on Next.js 16 + MapLibre GL + live OpenStreetMap OSRM/Nominatim pipelines and is architected for AWS ap-south-1 (Mumbai) with Amplify Hosting, API Gateway, Lambda, DynamoDB, private S3 with BlockPublicAccess, Cognito RBAC, and Amazon Bedrock multimodal visual triage.",
      action: { type: "NAVIGATE", url: "/features", label: "View Capabilities" } satisfies CopilotAction,
      actions: [],
    });
  }

  if (lower.includes("passcode") || lower.includes("admin login") || lower.includes("how to sign in")) {
    return NextResponse.json({
      reply:
        'Open /login and sign in as City Intelligence Administrator using passcode "raahi-city-2026" (or Moderator "raahi-mod-2026").',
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

  // 8. Segment-specific & Citywide Place Knowledge Q&A ("tell me about Church Street", "how is Koramangala?", "how is Bandra?")
  const isInfoQuestion =
    lower.includes("tell me about") ||
    lower.includes("how is") ||
    lower.includes("is ") ||
    lower.includes("status of") ||
    lower.includes("info on") ||
    lower.includes("details about") ||
    lower.includes("what about");

  if (isInfoQuestion) {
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
        const weightedScore =
          score +
          1 / (1 + Math.max(0, firstIdx)) +
          (segWords.length > 0 ? score / segWords.length : 0);
        if (weightedScore > bestScore) {
          bestScore = weightedScore;
          bestSeg = seg;
        }
      }
    }
    if (bestScore > 0 && bestSeg) {
      return NextResponse.json({
        reply: `${bestSeg.name} (${bestSeg.city === "bengaluru" ? "Bengaluru" : "Mumbai Powai"}) is ${bestSeg.verificationStatus.replace(/_/g, " ")}. Length: ${bestSeg.segmentLength}m, Width: ${
          bestSeg.measuredWidth !== null ? `${bestSeg.measuredWidth}m` : "UNKNOWN"
        }, Incline: ${
          bestSeg.measuredIncline !== null ? `${bestSeg.measuredIncline}%` : "UNKNOWN"
        }, Surface: ${bestSeg.surface}. ${bestSeg.notes}`,
        action: {
          type: "NAVIGATE",
          url: `/navigate/segment/${bestSeg.segmentId}`,
          label: `Inspect ${bestSeg.name}`,
        } satisfies CopilotAction,
        actions: [],
      });
    }

    const { dest: matchedCityPlace } = detectCityPlacesInMessage(text);
    if (matchedCityPlace) {
      return NextResponse.json({
        reply: `${matchedCityPlace.name} (${matchedCityPlace.zone}, ${matchedCityPlace.city === "bengaluru" ? "Bengaluru" : "Mumbai"}): ${matchedCityPlace.accessibilityNote} Ask "Take me to ${matchedCityPlace.aliases[0]}" to map a live street corridor.`,
        action: {
          type: "NAVIGATE",
          url: `/navigate?city=${matchedCityPlace.city}`,
          label: `View ${matchedCityPlace.name} on Map`,
        } satisfies CopilotAction,
        actions: [],
      });
    }
  }

  // 9. Switch mobility profile directly
  const detectedProfile = detectProfile(text);
  const { originId, destId } = detectNodesInMessage(text, db.nodes);
  const { origin: cityOrig, dest: cityDest } = detectCityPlacesInMessage(text);

  if (
    detectedProfile &&
    !destId &&
    !cityDest &&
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

  // 10. Switch whole-city extent if only city name mentioned ("show whole bangalore", "open mumbai map")
  const hasExplicitTripPhrase =
    lower.includes("from ") ||
    lower.includes(" to ") ||
    lower.includes("route") ||
    lower.includes("take me") ||
    lower.includes("directions");

  if (
    !hasExplicitTripPhrase &&
    (lower.includes("bangalore") || lower.includes("bengaluru")) &&
    !destId &&
    !cityDest
  ) {
    const nav: CopilotAction = {
      type: "NAVIGATE",
      url: "/navigate?city=bengaluru&origin=blr-majestic&dest=blr-church-east",
      label: "Open Whole Bengaluru Map",
    };
    const setAct: CopilotAction = {
      type: "SET_ROUTE",
      originNodeId: "blr-majestic",
      destinationNodeId: "blr-church-east",
    };
    return NextResponse.json({
      reply:
        "Opening the full Bengaluru network — covering all 35+ hubs from Yelahanka & Kempegowda Airport to Koramangala, Whitefield, Jayanagar, Indiranagar, Majestic, and Electronic City.",
      action: nav,
      actions: currentPath.startsWith("/navigate") ? [setAct] : [nav, setAct],
    });
  }

  if (
    !hasExplicitTripPhrase &&
    (lower.includes("mumbai") || lower.includes("powai") || lower.includes("iit")) &&
    !destId &&
    !cityDest
  ) {
    const nav: CopilotAction = {
      type: "NAVIGATE",
      url: "/navigate?city=mumbai&origin=node-main-gate&dest=node-infinite-east",
      label: "Open Whole Mumbai Map",
    };
    const setAct: CopilotAction = {
      type: "SET_ROUTE",
      originNodeId: "node-main-gate",
      destinationNodeId: "node-infinite-east",
    };
    return NextResponse.json({
      reply:
        "Opening the full Mumbai network — covering IIT Bombay Powai plus South Mumbai (CSMT, Colaba, Marine Drive), Bandra, BKC, Dadar, Andheri, Borivali, Thane, and Vashi.",
      action: nav,
      actions: currentPath.startsWith("/navigate") ? [setAct] : [nav, setAct],
    });
  }

  // 11. Audited Graph Route Intent (if exact pilot graph pairs matched cleanly)
  const bothAuditedNodesExist = Boolean(
    originId &&
      destId &&
      db.nodes.some((n) => n.nodeId === originId) &&
      db.nodes.some((n) => n.nodeId === destId)
  );
  const preferCitywideRoute =
    Boolean(cityOrig && cityDest) &&
    (!cityOrig?.linkedGraphNodeId || !cityDest?.linkedGraphNodeId);

  if (bothAuditedNodesExist && originId && destId && !preferCitywideRoute && !lower.includes("from koramangala") && !lower.includes("whitefield")) {
    const profileType = detectedProfile ?? "manual_wheelchair";
    const result = calculateContinuityRoutes({
      nodes: db.nodes,
      segments: db.segments,
      originNodeId: originId,
      destinationNodeId: destId,
      profileType,
    });

    if (
      result.recommendedRoute ||
      result.alternativeRoutes.length > 0 ||
      result.disqualifiedShorterRoutes.length > 0
    ) {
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
  }

  // 12. Full-City Bengaluru & Mumbai Routing ("Take me from Koramangala to Indiranagar", "CSMT to Gateway", OR arbitrary "from X to Y" via Nominatim!)
  let resolvedOrig: CityPlace | null = cityOrig;
  let resolvedDest: CityPlace | null = cityDest;

  if ((!resolvedOrig || !resolvedDest) && hasExplicitTripPhrase) {
    const fromTo = text.match(/from\s+(.+?)\s+to\s+(.+)/i);
    if (fromTo) {
      const oPhrase = fromTo[1].trim();
      const dPhrase = fromTo[2].trim();
      if (!resolvedOrig) {
        resolvedOrig =
          matchCityPlaces(oPhrase, "all", 1)[0] ??
          (await liveGeocodeIndianCity(oPhrase, "all"));
      }
      if (!resolvedDest) {
        resolvedDest =
          matchCityPlaces(dPhrase, "all", 1)[0] ??
          (await liveGeocodeIndianCity(dPhrase, resolvedOrig?.city ?? "all"));
      }
    } else if (!resolvedDest) {
      const toOnly = text.match(/(?:to|reach|visit|go)\s+([a-z0-9\s.,'-]{3,40})/i);
      if (toOnly) {
        const dPhrase = toOnly[1].trim();
        resolvedDest =
          matchCityPlaces(dPhrase, "all", 1)[0] ??
          (await liveGeocodeIndianCity(dPhrase, "all"));
        if (resolvedDest && !resolvedOrig) {
          resolvedOrig =
            resolvedDest.city === "bengaluru"
              ? CITYWIDE_PLACES.find((p) => p.placeId === "place-blr-majestic")!
              : CITYWIDE_PLACES.find((p) => p.placeId === "place-bom-csmt")!;
        }
      }
    }
  }

  if (resolvedOrig && resolvedDest) {
    const profileType = detectedProfile ?? "manual_wheelchair";
    const targetCity = resolvedDest.city;
    const origEp: CityEndpoint = {
      label: resolvedOrig.name,
      coordinates: resolvedOrig.coordinates,
      city: resolvedOrig.city,
      nodeId: resolvedOrig.linkedGraphNodeId,
    };
    const destEp: CityEndpoint = {
      label: resolvedDest.name,
      coordinates: resolvedDest.coordinates,
      city: resolvedDest.city,
      nodeId: resolvedDest.linkedGraphNodeId,
    };

    const cityResult = await calculateCitywideRoute({
      origin: origEp,
      dest: destEp,
      profileType,
    });
    const activeR =
      cityResult.recommendedRoute ??
      cityResult.alternativeRoutes[0] ??
      cityResult.disqualifiedShorterRoutes[0];
    const distKm = activeR ? (activeR.totalDistanceMeters / 1000).toFixed(2) : "?";
    const mins = activeR?.estimatedDurationMinutes ?? "?";

    const url = `/navigate?city=${targetCity}&olabel=${encodeURIComponent(origEp.label)}&olng=${origEp.coordinates[0]}&olat=${origEp.coordinates[1]}&dlabel=${encodeURIComponent(destEp.label)}&dlng=${destEp.coordinates[0]}&dlat=${destEp.coordinates[1]}&profile=${encodeURIComponent(profileType)}`;

    const navAction: CopilotAction = {
      type: "NAVIGATE",
      url,
      label: `Open ${origEp.label} → ${destEp.label}`,
    };
    const setCityAct: CopilotAction = {
      type: "SET_CITY_ROUTE",
      city: targetCity,
      origin: origEp,
      destination: destEp,
      profileType,
    };

    return NextResponse.json({
      reply: `Mapped live ${targetCity === "bengaluru" ? "Bengaluru" : "Mumbai"} street route from ${origEp.label} to ${destEp.label} (${distKm} km, ~${mins} min for ${profileType.replace("_", " ")}). ${resolvedDest.accessibilityNote}`,
      action: navAction,
      actions: [navAction, setCityAct],
    });
  }

  // 13. Voice Report Dictation / Barrier Reporting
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

  // 14. Click any button/link by spoken label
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

  // 15. Page navigation intents
  const pageIntents: Array<{ keywords: string[]; url: string; reply: string; label: string }> = [
    {
      keywords: ["stories", "people", "real life", "impact", "case stud", "journeys"],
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
      keywords: ["open about", "about page", "about path", "go to about"],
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

  // 16. Live Network Intelligence Q&A across BOTH Bengaluru & Mumbai
  if (
    lower.includes("metric") ||
    lower.includes("coverage") ||
    lower.includes("accessibility") ||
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
      reply: `PATH monitors ${db.nodes.length} audited junctions, ${net.totalSegments} detailed corridors (${net.verifiedCoveragePct}% verified accessible), and ${CITYWIDE_PLACES.length}+ citywide hubs plus live OpenStreetMap street routing across all of Bengaluru & Mumbai. Active barriers: ${barriers.map((b) => b.name).join("; ")}. Critical bottlenecks: ${bridgeNames || "None"}.`,
      action: { type: "NONE" } satisfies CopilotAction,
      actions: [],
    });
  }

  // 17. Catch-all Place / Keyword Knowledge Synthesis — NEVER say "I don't have data"
  const fallbackPlaceMatch = matchCityPlaces(text, "all", 1)[0] ?? (await liveGeocodeIndianCity(text, "all"));
  if (fallbackPlaceMatch) {
    return NextResponse.json({
      reply: `${fallbackPlaceMatch.name} (${fallbackPlaceMatch.zone}) is mapped in PATH's ${fallbackPlaceMatch.city === "bengaluru" ? "Bengaluru" : "Mumbai"} network. ${fallbackPlaceMatch.accessibilityNote} Ask "Take me to ${fallbackPlaceMatch.aliases[0]}" to open a step-free route.`,
      action: {
        type: "NAVIGATE",
        url: `/navigate?city=${fallbackPlaceMatch.city}`,
        label: `Locate ${fallbackPlaceMatch.name}`,
      } satisfies CopilotAction,
      actions: [],
    });
  }

  return NextResponse.json({
    reply: `PATH covers the entire Bengaluru and Mumbai metropolitan networks — combining ${db.segments.length} field-audited corridors, ${CITYWIDE_PLACES.length}+ major metro/hospital/civic hubs, live OpenStreetMap Nominatim place search, and OSRM street-level routing under CPWD 2021 guidelines. For "${text}", try asking "Route from Koramangala to Indiranagar", "Route from CSMT to Gateway of India", "Who will see this website?", or "What barriers exist right now?".`,
    action: { type: "NONE" } satisfies CopilotAction,
    actions: [],
  });
}
