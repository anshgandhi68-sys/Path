import { NextResponse } from "next/server";
import { z } from "zod";
import { MOBILITY_PROFILE_TYPES } from "@/lib/types/raahi";
import { calculateCitywideRoute } from "@/lib/routing/city-router";

const EndpointSchema = z.object({
  label: z.string().trim().min(1).max(200),
  coordinates: z.tuple([z.number().min(68).max(98), z.number().min(6).max(38)]),
  city: z.enum(["bengaluru", "mumbai"]).optional(),
  nodeId: z.string().max(120).optional(),
});

const CityRouteSchema = z.object({
  origin: EndpointSchema,
  destination: EndpointSchema,
  profileType: z.enum(MOBILITY_PROFILE_TYPES).default("manual_wheelchair"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CityRouteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid origin, destination, or mobility profile.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await calculateCitywideRoute({
      origin: parsed.data.origin,
      dest: parsed.data.destination,
      profileType: parsed.data.profileType,
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to calculate citywide route." },
      { status: 500 }
    );
  }
}
