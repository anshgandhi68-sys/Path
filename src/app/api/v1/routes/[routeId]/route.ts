import { NextResponse } from "next/server";
import { getCachedRouteResult } from "@/lib/storage/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ routeId: string }> }
) {
  const { routeId } = await context.params;
  const cached = getCachedRouteResult(routeId);
  if (!cached) {
    return NextResponse.json(
      {
        error:
          "Route snapshot not found or expired (RAAHI does not permanently retain personal journey histories).",
      },
      { status: 404 }
    );
  }
  return NextResponse.json(cached);
}
