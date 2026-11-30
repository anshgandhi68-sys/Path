# RAAHI — Implementation Plan & Project Checklist

## Phase Checklist
- [x] **Phase 0: Workspace Audit & Architecture** — Environment audited (Node v26.10, Next.js scaffolded), `/docs/*` 12-document specification suite authored.
- [x] **Phase 1: Design System & Website Foundation** — Editorial architectural design system (`Inter` 200–600, `#F6F5F1` stone + `#0E1621` midnight navy + `#0D7377` teal), WCAG 2.2 AA navigation, `/`, `/about`, `/privacy`, `/how-it-works`, `/profile`, `/settings`, `/login`.
- [x] **Phase 2: Geospatial Foundation** — IIT Bombay Powai bounded pilot graph (16 nodes, 21 segments), OSM Overpass normalizer (`scripts/import-osm.ts`), MapLibre GL JS map + accessible text table, `/navigate/segment/[id]`.
- [x] **Phase 3: Journey Continuity Engine** — Hard-constraint evaluator, two-pass Yen's K-shortest paths, unknown-data handling, temporary obstruction expiry, route comparison & explainability UI (`/navigate`, `/navigate/results`, `/navigate/route/[id]`).
- [x] **Phase 4: RAAHI Vision** — Camera/photo reporting (`/report`, `/report/[id]`, `/survey`, `/evidence`), magic-byte file validation, private storage, Bedrock + honest manual fallback adapter, duplicate & corroboration integrity.
- [x] **Phase 5: City Intelligence** — RBAC-protected `/city`, `/city/map`, `/city/reports`, `/city/segments`, `/city/segments/[id]`, `/city/interventions`, `/city/audit`, Tarjan articulation-bridge analysis, 7-factor prioritisation, evidence-gated resolution.
- [x] **Phase 6: Security & Quality** — 17 automated Vitest tests (8 routing/evidence/AI/OSM + 8 security/RBAC/upload tests), `tsc --noEmit`, `eslint`, and production `next build` verified passing.
- [x] **Phase 7 (Preparation): AWS IaC & Deployment Guide** — AWS CDK stack (`infra/`), `amplify.yml`, cost & Free Tier estimate (`ap-south-1`). *Awaiting user approval before provisioning live billable AWS resources.*
- [x] **Phase 8: Hackathon Submission Package** — `README.md`, Idea Brief, AWS Build Summary, 3-minute Demo Script, Judge Q&A in `/submission/`.
