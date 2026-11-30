# RAAHI — Security, Privacy & Safety Architecture

## 1. Security Controls
- **Authentication & RBAC:** All `/api/v1/admin/*` routes and `/city/*` administrative views validate an `HttpOnly`, `SameSite=Lax`, HMAC-SHA256 signed session token (or Amazon Cognito JWT in AWS mode) on the server. Unauthenticated requests receive `401 Unauthorized`; insufficient roles receive `403 Forbidden`.
- **Upload Security:**
  - Enforce allowed MIME types (`image/jpeg`, `image/png`, `image/webp`) AND validate binary **magic bytes** server-side (preventing spoofed `.exe`/`.html` uploads).
  - Hard limit `5 MB` per upload.
  - Private storage (`S3 BlockPublicAccess` / local `.raahi-data/evidence/` outside `public/`). Images are never placed in `public/` and never exposed without authenticated review authorization.
- **Input Validation & Injection Defense:** Strict `zod` schemas on every API endpoint, rejecting unexpected fields, clamping coordinate bounds, and sanitizing filenames.
- **Abuse & Rate Limiting:** Sliding-window rate limiter on `/api/v1/reports`, `/api/v1/evidence/*`, and `/api/v1/auth/session`.
- **Duplicate & Corroboration Integrity:** Contributor fingerprint hashes (`HMAC(ip + userAgent + sessionSalt)`) prevent the same user from submitting duplicate corroborations to artificially inflate `COMMUNITY_CORROBORATED` status.
- **Secret Management:** Zero AWS keys or secrets committed to source or `NEXT_PUBLIC_*` variables.

## 2. Privacy & Data Minimization
- Explicit user consent checkbox required before capturing browser GPS coordinates or uploading street photographs.
- Individual journey histories (`origin -> destination` pairs) are **never** stored permanently in user profiles or public analytics.
- Contributor identifiers are pseudonymized before persistence; public report tracking (`/report/[id]`) omits contributor identity and exact device coordinates.

## 3. Physical Safety Disclaimers
- RAAHI never guarantees physical safety or complete accessibility.
- Unmapped segments (`UNKNOWN`) are explicitly flagged and never promoted to `VERIFIED_ACCESSIBLE`.
- AI visual triage suggestions (`VisionAnalyzerAdapter`) are advisory only and require human verification before modifying graph accessibility state.
