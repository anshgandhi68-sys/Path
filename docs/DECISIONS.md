# RAAHI — Architecture Decision Records (ADR)

## ADR-001: Bounded Pilot Graph in Versioned JSON + DynamoDB/Local Store vs. PostGIS
- **Context:** The MVP targets a bounded campus/neighbourhood pilot (~50–500 pedestrian segments). Provisioning Amazon RDS PostgreSQL + PostGIS costs ~$15–$30/month minimum and adds VPC/NAT complexity.
- **Decision:** Store the bounded pedestrian graph as a versioned GeoJSON-compatible graph artifact (local `.raahi-data/` in dev, private S3 object cached in Lambda memory in AWS) and store transactional reports/observations/interventions/audit logs in an atomic repository (`LocalJsonRepository` for dev/CI, `DynamoDbRepository` for AWS).
- **Consequences:** Zero idle RDS cost, < 5ms in-memory graph routing & Tarjan bottleneck analysis, clean upgrade path to PostGIS if scaling to city-wide (>50k segment) coverage.

## ADR-002: Hard Constraints Separated from Soft Costs in Routing
- **Context:** Standard weighted Dijkstra can pick a dangerous route with stairs if it is significantly shorter than a step-free detour.
- **Decision:** Implement a two-pass constrained Yen's K-shortest paths engine where incompatible hard barriers (`stepsPresent=yes`, `VERIFIED_BARRIER`, width/incline violations) set edge feasibility to `false` before computing soft costs.

## ADR-003: Interchangeable AI Vision Adapter with Honest Manual Fallback
- **Context:** Amazon Bedrock model access (`ap-south-1`) depends on AWS account enablement and may be unavailable locally or offline.
- **Decision:** Define `VisionAnalyzerAdapter`. When Bedrock credentials/model access are unavailable, return `provider: "manual_fallback"`, `status: "AI_UNAVAILABLE"` without synthesizing fake confidence numbers, and require human verification in all cases.

## ADR-004: Editorial Architectural UI Converted to RAAHI Accessibility Identity
- **Decision:** Adopt the clean editorial architectural layout system (Inter 200/300/400/500/600, generous stone `#F6F5F1` and dark `#0E1621` contrast bands, thin 4px progress bars, subtle 700ms hover transitions, `prefers-reduced-motion` support) paired with RAAHI's midnight navy (`#0E1621`), refined teal (`#0D7377`), and WCAG 2.2 AA multi-cue risk semantics (icons + text labels + patterns, never colour alone).
