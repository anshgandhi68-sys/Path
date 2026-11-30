# RAAHI — Test Strategy

## 1. Automated Unit & Integration Tests (`Vitest`)
Every core rule from Section 21 of the engineering specification is verified deterministically:
1. **Route Test 1 (Hard Barrier Exclusion):** Shortest path has a verified staircase; alternative is longer but step-free. Manual/Powered Wheelchair profile selects step-free alternative and explains why the shorter path was disqualified.
2. **Route Test 2 (Unknown Segment Disclosure):** Route containing an `UNKNOWN` segment prominently discloses unknown length and never claims full verification.
3. **Route Test 3 (Live Obstruction Recalculation):** Verifying a new obstruction report updates the segment to `VERIFIED_BARRIER`/`TEMPORARILY_BLOCKED` and recalculating reroutes around it.
4. **Route Test 4 (Temporary Obstruction Expiry):** Expired temporary obstruction (`expiresAt < now`) does not permanently block routing and transitions out of active verified blockage.
5. **Route Test 5 (Independent Profile Evaluation):** Manual Wheelchair, Powered Wheelchair, and Limited-Mobility Pedestrian evaluate the exact same origin/destination independently based on their constraints.
6. **Route Test 6 (No Verified Route State):** When all connecting paths contain hard barriers or unverified segments, returns `NO_VERIFIED_ROUTE` with `"No fully verified accessible route is currently available."`.
7. **Route Test 7 (Duplicate & Corroboration Integrity):** Spatial + category duplicate detection flags duplicate reports; repeated submissions from the same contributor fingerprint do not inflate corroboration count.
8. **Route Test 8 (AI Unavailable Fallback):** With Bedrock disabled/unavailable, `VisionAnalyzerAdapter` returns honest manual-fallback status while reporting, verification, and routing continue uninterrupted.

## 2. Security Tests (`Vitest`)
- Unauthenticated/non-admin requests to `/api/v1/admin/*` return `401`/`403`.
- Invalid MIME / spoofed magic bytes / oversized (`> 5 MB`) image uploads return `400`/`413`.
- Private image access without authorization returns `403`.
- Malicious XSS/oversized payloads rejected by Zod validation.
- No AWS credentials or secrets leaked in `NEXT_PUBLIC_*` or client bundles.

## 3. Build, Lint & Browser Verification
- `npx tsc --noEmit` (zero TypeScript errors)
- `npm run lint` (ESLint clean)
- `npm run build` (Next.js production build passes)
- Live browser verification of font loading (`Inter` 200–600), WCAG contrast/keyboard focus, and full 16-step Hackathon Demo Scenario.
