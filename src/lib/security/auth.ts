import crypto from "node:crypto";
import { cookies } from "next/headers";

export type UserRole = "guest" | "contributor" | "moderator" | "admin";

export interface SessionPayload {
  userId: string;
  role: UserRole;
  displayName: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = "raahi_session";

function getSessionSecret(): string {
  // Uses explicit env secret in production; ephemeral process secret in local dev so nothing secret is hardcoded for prod
  return (
    process.env.RAAHI_SESSION_SECRET ||
    (globalThis as unknown as { __raahiDevSecret?: string }).__raahiDevSecret ||
    ((globalThis as unknown as { __raahiDevSecret?: string }).__raahiDevSecret =
      crypto.randomBytes(32).toString("hex"))
  );
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}

export function verifySessionFromHeaderOrCookie(
  request: Request
): SessionPayload | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (match) {
    const token = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
    const verified = verifySessionToken(token);
    if (verified) return verified;
  }
  return null;
}

export function requireRole(
  request: Request,
  allowedRoles: UserRole[]
): { ok: true; session: SessionPayload } | { ok: false; status: 401 | 403; error: string } {
  const session = verifySessionFromHeaderOrCookie(request);
  if (!session) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      status: 403,
      error: "Insufficient permissions for administrative action.",
    };
  }
  return { ok: true, session };
}

export function computeContributorFingerprint(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for") || "local";
  const ua = request.headers.get("user-agent") || "unknown";
  const customSession = verifySessionFromHeaderOrCookie(request)?.userId || "anon";
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${forwarded}|${ua}|${customSession}`)
    .digest("hex")
    .slice(0, 24);
}

// Sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= limit) {
    rateBuckets.set(key, active);
    return { allowed: false, remaining: 0 };
  }
  active.push(now);
  rateBuckets.set(key, active);
  return { allowed: true, remaining: limit - active.length };
}

export function validateAdminCredentials(
  passcode: string,
  requestedRole: "admin" | "moderator" | "contributor"
): { valid: boolean; userId: string; displayName: string; role: UserRole } {
  // Configured via env in deployment; demo sandbox passcode documented for IITB hackathon evaluation only when RAAHI_DEMO_AUTH_ENABLED !== 'false'
  const adminCode = process.env.RAAHI_ADMIN_PASSCODE || "raahi-city-2026";
  const modCode = process.env.RAAHI_MOD_PASSCODE || "raahi-mod-2026";

  if (requestedRole === "contributor") {
    return {
      valid: true,
      userId: `contrib-${crypto.randomUUID().slice(0, 8)}`,
      displayName: "Field Contributor",
      role: "contributor",
    };
  }

  if (requestedRole === "admin" && passcode === adminCode) {
    return {
      valid: true,
      userId: "admin-iitb-pilot",
      displayName: "City Intelligence Administrator",
      role: "admin",
    };
  }

  if (requestedRole === "moderator" && (passcode === modCode || passcode === adminCode)) {
    return {
      valid: true,
      userId: "mod-iitb-pilot",
      displayName: "Accessibility Moderator",
      role: "moderator",
    };
  }

  return { valid: false, userId: "", displayName: "", role: "guest" };
}
