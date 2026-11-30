import type {
  MobilityConstraints,
  MobilityProfile,
  MobilityProfileType,
} from "@/lib/types/raahi";

export const DEFAULT_PROFILES: Record<MobilityProfileType, MobilityProfile> = {
  manual_wheelchair: {
    profileId: "profile-manual-wheelchair",
    userId: "default",
    profileType: "manual_wheelchair",
    label: "Manual Wheelchair",
    description:
      "Prioritizes step-free continuity, ramp gradients within 1:12 (8.3%), flush kerb transitions, firm smooth surfaces, and >= 0.90 m clear width.",
    configurableConstraints: {
      minWidthMeters: 0.9,
      maxInclinePct: 8.3,
      allowStairs: false,
      requireKerbRamp: true,
      maxAcceptableWalkingMeters: 3000,
      allowUnknownSegments: true,
      avoidRoughSurfaces: true,
      travelSpeedMps: 1.0,
    },
    thresholdSource:
      "CPWD Harmonised Guidelines & Standards for Universal Accessibility in India (2021): 1:12 max ramp gradient (8.3%), 0.90m minimum clear pinch-point width.",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  powered_wheelchair: {
    profileId: "profile-powered-wheelchair",
    userId: "default",
    profileType: "powered_wheelchair",
    label: "Powered Wheelchair",
    description:
      "Requires wider clear pathways (>= 1.05 m) for turning radius and kerb ramps; tolerates slightly steeper compliant gradients up to 10%.",
    configurableConstraints: {
      minWidthMeters: 1.05,
      maxInclinePct: 10.0,
      allowStairs: false,
      requireKerbRamp: true,
      maxAcceptableWalkingMeters: 5000,
      allowUnknownSegments: true,
      avoidRoughSurfaces: true,
      travelSpeedMps: 1.35,
    },
    thresholdSource:
      "CPWD Universal Accessibility Guidelines (2021) + powered mobility chassis turning & width allowance (1.05m minimum corridor width).",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  limited_mobility: {
    profileId: "profile-limited-mobility",
    userId: "default",
    profileType: "limited_mobility",
    label: "Limited-Mobility Pedestrian",
    description:
      "Avoids long stair flights and steep slopes by default, favours shorter total walking distance, even surfaces, and resting opportunities.",
    configurableConstraints: {
      minWidthMeters: 0.75,
      maxInclinePct: 12.0,
      allowStairs: false,
      requireKerbRamp: false,
      maxAcceptableWalkingMeters: 1600,
      allowUnknownSegments: true,
      avoidRoughSurfaces: false,
      travelSpeedMps: 0.85,
    },
    thresholdSource:
      "Configurable ambulatory endurance baseline (0.85 m/s walking pace, 12% max sustained slope, stair avoidance toggleable).",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
};

export function resolveConstraints(
  profileType: MobilityProfileType,
  overrides?: Partial<MobilityConstraints>
): MobilityConstraints {
  const base = DEFAULT_PROFILES[profileType].configurableConstraints;
  return {
    ...base,
    ...(overrides ?? {}),
  };
}
