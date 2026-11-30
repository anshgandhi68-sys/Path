import { NextResponse } from "next/server";
import { verifySessionFromHeaderOrCookie } from "@/lib/security/auth";

export async function GET(request: Request) {
  const session = verifySessionFromHeaderOrCookie(request);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      role: "guest",
      displayName: "Public Navigator",
    });
  }
  return NextResponse.json({
    authenticated: true,
    userId: session.userId,
    role: session.role,
    displayName: session.displayName,
  });
}
