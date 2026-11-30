# RAAHI — API Specification (v1)

All endpoints return JSON with explicit HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`) and validate payloads using `zod`.

## Public & Navigation Endpoints
- `GET /api/v1/health` — Service health, dataset mode (`synthetic_demo` / `field_observation`), AI adapter status.
- `GET /api/v1/graph?profile=...&includeDemo=true` — Returns pilot `GRAPH_NODE[]`, `GRAPH_SEGMENT[]`, and summary coverage metrics.
- `GET /api/v1/segments/nearby?lat=...&lng=...&radiusMeters=250` — Geospatial Haversine search returning nearest segments ordered by distance.
- `GET /api/v1/segments/{segmentId}` — Detailed segment attributes, observations, and active interventions.
- `POST /api/v1/routes/calculate` — Executes the **Journey Continuity Engine** (`originNodeId`/`originCoords`, `destinationNodeId`/`destinationCoords`, `profileType`, optional `customConstraints`). Returns eligible alternatives, rejected shorter routes with blocking barrier explanation, unknown-segment breakdown, or explicit `NO_VERIFIED_ROUTE` state.
- `GET /api/v1/routes/{routeId}` — Retrieves a cached route calculation snapshot (ephemeral in-memory/TTL cache; no personal journey history stored permanently).
- `POST /api/v1/routes/recalculate` — Re-evaluates a route against current live graph state (e.g., after a barrier is verified).

## Reporting, Surveys & Vision Endpoints
- `POST /api/v1/evidence/upload-url` — Validates file type (`image/jpeg`, `image/png`, `image/webp`) and size (`<= 5 MB`), returns secure upload token / private S3 presigned URL.
- `POST /api/v1/evidence/upload` — Receives multipart/raw image bytes, verifies magic bytes, stores privately, and runs `VisionAnalyzerAdapter` (Bedrock or honest manual fallback).
- `GET /api/v1/evidence/{imageKey}` — Authenticated/signed private image retrieval (admin/moderator or authorized preview token only; returns `403` for unauthorized public access).
- `POST /api/v1/reports` — Creates a `BARRIER_REPORT` + `OBSERVATION`, checks duplicate proximity, prevents self-corroboration inflation, returns tracking reference.
- `GET /api/v1/reports/{reportId}` / `GET /api/v1/reports/{reportId}/status` — Public tracking status without exposing contributor PII or raw private coordinates beyond segment context.
- `POST /api/v1/surveys` — Submits a structured guided field survey (`UNKNOWN` allowed for uncertain physical measurements).

## Authentication & Profile Endpoints
- `POST /api/v1/auth/session` — Signs in (Administrator/Moderator/Field Contributor) via verified credentials/Cognito adapter and sets `HttpOnly`, `SameSite=Lax` signed session cookie.
- `DELETE /api/v1/auth/session` — Signs out and clears session cookie.
- `GET /api/v1/auth/me` — Returns current session role (`guest` | `contributor` | `admin`).
- `GET /api/v1/profile` & `PUT /api/v1/profile` — Reads/saves user-configurable mobility constraints (cookie/session-scoped, minimal data).

## Administrator & City Intelligence Endpoints (RBAC Protected: `401`/`403`)
- `GET /api/v1/admin/dashboard` — Live network state counts, bottleneck articulation points, essential destination connectivity, and coverage metrics.
- `GET /api/v1/admin/reports` — Lists pending/reviewed reports with duplicate flags and AI triage suggestions.
- `POST /api/v1/admin/reports/{reportId}/verify` — Verifies report, updates segment state, records `VERIFICATION` and `AUDIT_LOG`.
- `POST /api/v1/admin/reports/{reportId}/reject` — Rejects report with reason, records `VERIFICATION` and `AUDIT_LOG`.
- `GET /api/v1/admin/interventions` / `POST /api/v1/admin/interventions` — Lists/generates prioritized interventions with transparent scoring breakdown.
- `POST /api/v1/admin/interventions/{id}/assign` & `POST /api/v1/admin/interventions/{id}/update` — Updates status; enforces supporting evidence before `RESOLVED`.
- `GET /api/v1/admin/audit` — Returns chronological `AUDIT_LOG`.
- `POST /api/v1/demo/reset` — Resets synthetic demonstration dataset back to deterministic baseline.
