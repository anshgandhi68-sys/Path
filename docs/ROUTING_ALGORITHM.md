# RAAHI — Journey Continuity Engine (Routing Algorithm)

## 1. Design Principle
Traditional shortest-path routing fails accessibility because a weighted average lets a 200m shortcut with 12 stairs defeat a 450m step-free route. RAAHI strictly separates **Hard Feasibility Constraints** from **Soft Route Quality Costs**.

## 2. Routing Pipeline
1. **Resolve Coordinates / Nodes:** Map origin and destination to nearest connected pedestrian nodes (`GRAPH_NODE`).
2. **Load Active Graph & Temporal State:** Evaluate segment `obstructionExpiresAt` against current time; expired temporary obstructions automatically downgrade from active blockage to `STALE` / requiring re-verification (never remaining permanent barriers).
3. **Evaluate Each Segment Against Profile:**
   - **Hard Barriers (Infeasible when `strictMode` or excluded from verified-eligible set):**
     - `verificationStatus === "VERIFIED_BARRIER"`
     - `verificationStatus === "TEMPORARILY_BLOCKED"` (and not expired)
     - `stepsPresent === "yes"` when `profile.allowStairs === false`
     - `measuredWidth !== null && measuredWidth < profile.minWidthMeters`
     - `measuredIncline !== null && Math.abs(measuredIncline) > profile.maxInclinePct`
     - `kerbRampAvailable === "no"` when `profile.requireKerbRamp === true`
     - `surface === "broken"` for wheelchair profiles
   - **Soft Cost Factors (applied only to feasible segments):**
     - Base distance (`segmentLength` meters)
     - Unknown uncertainty multiplier (`UNKNOWN`: `+1.6x` effective cost + tracked in `unknownLengthMeters`)
     - Reported-unverified caution multiplier (`REPORTED_UNVERIFIED`: `+1.35x`)
     - Stale evidence multiplier (`STALE` or > 90 days old: `+1.25x`)
     - Surface friction penalty (`gravel`, `cobblestone`, `bad` smoothness)
     - Steep-but-tolerable incline penalty
4. **Two-Pass Constrained Yen's K-Shortest Paths (`K = 3`):**
   - **Pass A (Strict Verified-Preferred Graph):** Excludes all hard barriers AND optionally excludes `UNKNOWN` segments (`strictVerifiedOnly`) to find fully verified accessible routes.
   - **Pass B (Best-Known Alternative with Uncertainty Disclosure):** Excludes verified hard barriers, permits `UNKNOWN` / `REPORTED_UNVERIFIED` segments with explicit penalty and warning metadata.
   - **Pass C (Fallback Diagnostic Shortest Path):** Computed solely to show the user *which* critical barrier (e.g., `"Main Gate Footbridge Stairs"`) disqualified the shorter path and why RAAHI routed around it!
5. **No-Verified-Route Handling:**
   - If Pass A produces no route without hard barriers or unknown segments, RAAHI explicitly returns `status: "NO_VERIFIED_ROUTE"` with message:
     > `"No fully verified accessible route is currently available."`
   - Any Pass B route is clearly separated as a `"Best-known alternative (contains unverified sections)"` with explicit safety disclaimer.

## 3. Documented Confidence Formula
Segment `evidenceConfidence` (`0.00` to `1.00`) is computed deterministically:
- `UNKNOWN`: `0.00`
- `osm_import` (unverified): `0.35` base (`+0.10` if `width` and `surface` present)
- `community_report` (`REPORTED_UNVERIFIED`): `0.45` (`+0.10` per independent corroboration, capped at `0.70`)
- `field_audit` / `VERIFIED_*`: `0.85` base (`+0.10` if photo/survey measurement present, `+0.05` if independently corroborated, capped at `1.00`), decaying by `-0.15` after 90 days (`STALE`).
