import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  checkRateLimit,
  computeContributorFingerprint,
  signSessionToken,
  validateAdminCredentials,
} from "@/lib/security/auth";

const SessionLoginSchema = z.object({
  role: z.enum(["admin", "moderator", "contributor"]),
  passcode: z.string().max(120).optional().default(""),
});

export async function POST(request: Request) {
  const fp = computeContributorFingerprint(request);
  const rl = checkRateLimit(`auth:${fp}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SessionLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sign-in payload." },
      { status: 400 }
    );
  }

  const authCheck = validateAdminCredentials(
    parsed.data.passcode,
    parsed.data.role
  );
  if (!authCheck.valid) {
    return NextResponse.json(
      { error: "Invalid administrator or moderator credentials." },
      { status: 401 }
    );
  }

  const token = signSessionToken({
    userId: authCheck.userId,
    role: authCheck.role,
    displayName: authCheck.displayName,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  });

  const res = NextResponse.json({
    authenticated: true,
    userId: authCheck.userId,
    role: authCheck.role,
    displayName: authCheck.displayName,
  });

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60,
  });

  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
