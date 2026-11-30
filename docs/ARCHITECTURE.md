# RAAHI — System Architecture

## 1. Architectural Overview
RAAHI is built as a modular full-stack Next.js (App Router + TypeScript) application with versioned REST APIs (`/api/v1/*`), an explainable geospatial routing engine, an interchangeable AI vision adapter, and an AWS-ready infrastructure-as-code stack (`infra/`).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    FRONTEND (Next.js App Router + React)                │
│  / (Editorial Landing)  │ /navigate (MapLibre + Continuity UI)          │
│  /report & /survey      │ /city (City Intelligence & Moderation)        │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTPS / REST (/api/v1/*)
┌───────────────────────────────▼─────────────────────────────────────────┐
│                    API & APPLICATION LAYER (Next.js / Lambda)           │
│  • Auth & RBAC Middleware (HMAC Session / Amazon Cognito Adapter)       │
│  • Zod Schema Validation + Sliding-Window Rate Limiter                  │
│  • Journey Continuity Engine (Hard Constraints + Yen K-Shortest Paths)  │
│  • Evidence & Deduplication Engine + Audit Logger                       │
│  • RAAHI Vision Service (Bedrock Multimodal Adapter + Manual Fallback)  │
│  • City Intelligence (Tarjan Articulation Points + Priority Scoring)    │
└───────┬──────────────────────────┬──────────────────────────┬───────────┘
        │                          │                          │
┌───────▼─────────┐      ┌─────────▼─────────┐      ┌─────────▼─────────┐
│ Graph & App DB  │      │  Private Media    │      │   AI Inference    │
│ Local JSON Store│      │ Local Private Dir │      │ Amazon Bedrock    │
│ (Dev/Pilot) /   │      │ (Dev) / Private   │      │ (ap-south-1) or   │
│ DynamoDB + S3   │      │ S3 Presigned URLs │      │ Honest Manual     │
│ Graph Artifact  │      │ (AWS Prod)        │      │ Fallback Adapter  │
└─────────────────┘      └───────────────────┘      └───────────────────┘
```

## 2. Storage & Geospatial Strategy (Economical Bounded MVP)
- **Why not DynamoDB for arbitrary spatial graph queries?** DynamoDB is a key-value/wide-column store without native 2D spatial indexing or graph traversal.
- **How RAAHI solves it economically:**
  1. The bounded pilot pedestrian graph (`nodes` + `segments` with GeoJSON geometries and attributes) is stored as a **versioned compact graph artifact** (in local `.raahi-data/` during development, or private S3 JSON artifact cached in Lambda memory with TTL in AWS).
  2. Nearby segment lookups (`/api/v1/segments/nearby`) use bounding-box pre-filtering + exact Haversine point-to-segment distance in memory over the bounded pilot graph (< 5ms for thousands of segments).
  3. Transactional records (`BARRIER_REPORT`, `OBSERVATION`, `VERIFICATION`, `INTERVENTION`, `AUDIT_LOG`, `MOBILITY_PROFILE`) are persisted in DynamoDB (or atomic local store in dev) and merged deterministically onto graph segment state.
  4. **Synthetic Demo Isolation:** Synthetic demonstration records are tagged with `datasetScope: "synthetic_demo"` and stored separately from genuine field records (`datasetScope: "field_observation"`). One-click reset restores only the deterministic demo seed.

## 3. Core Services & Deployment Targets
- **Frontend Hosting:** AWS Amplify Hosting (Next.js SSR + Static assets).
- **API & Compute:** Next.js Route Handlers (compatible with AWS Lambda + API Gateway HTTP API).
- **Database:** Amazon DynamoDB (`raahi-records` single-table / domain tables) + S3 graph artifact.
- **Private Storage:** Amazon S3 (block all public access, SSE-S3 encryption, presigned PUT/GET URLs).
- **Auth:** Amazon Cognito (Admin/Moderator groups) + local signed HTTP-only session fallback for isolated dev/testing.
- **AI Vision:** Amazon Bedrock (`ap-south-1`) behind `VisionAnalyzerAdapter`, with graceful manual fallback.
