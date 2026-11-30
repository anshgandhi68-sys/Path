# PATH — The Journey Continuity Engine

> **Every journey should be possible.**  
> *Do not just map the destination. Understand the entire journey.*

**Techfest IIT Bombay 2026–27 · Campus to Cloud Hackathon (Sponsored by AWS)**

PATH is an accessibility intelligence and adaptive pedestrian navigation platform for Indian cities. Instead of optimizing solely for shortest distance or averaging away critical obstacles, PATH models pedestrian corridors as a connected accessibility graph and evaluates **end-to-end journey continuity** for specific mobility profiles.

---

## Three Connected Products (One Shared Graph)
1. **PATH Navigate (`/navigate`)**: Profile-specific continuity routing (`Manual Wheelchair`, `Powered Wheelchair`, `Limited-Mobility Pedestrian`) on MapLibre GL JS + Carto streets, separating hard feasibility barriers from soft quality costs, disclosing `UNKNOWN` segments, and explaining why shorter stair routes were disqualified.
2. **PATH Vision (`/report`, `/survey`, `/evidence`)**: Clipboard paste (`Cmd+V` / `Ctrl+V`), drag-and-drop, and camera photo capture with magic-byte upload validation, live street evidence gallery & segment photos, duplicate & corroboration integrity, and an interchangeable Amazon Bedrock multimodal adapter with honest manual fallback.
3. **PATH City Intelligence (`/city`)**: Server-enforced RBAC administrative console featuring 6-state network visualization, evidence moderation, Tarjan articulation-bridge bottleneck analysis, explainable 7-factor prioritisation, and evidence-gated maintenance resolution.

---

## Quick Start (Local Development & Evaluation)
```bash
npm install
npm test        # 17 automated routing, evidence, vision fallback & security tests
npm run lint    # ESLint verification
npm run build   # Next.js production build
npm run dev     # Start local server at http://localhost:3000
```

### Demo Evaluation & Reset
- The bounded pilot dataset models **IIT Bombay Powai Campus & Approach Corridors** (`DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION`).
- Click **Reset Demo** in the top banner (or `POST /api/v1/demo/reset`) to restore synthetic demonstration records while preserving genuine field surveys.
- City Intelligence login (`/login`): Admin passcode `raahi-city-2026` (override via `RAAHI_ADMIN_PASSCODE`).

---

## Documentation & Deliverables
- Architecture & Specs: [`/docs`](./docs) (12 engineering specification documents)
- AWS CDK IaC (`ap-south-1`): [`/infra`](./infra) & [`amplify.yml`](./amplify.yml)
- OSM Overpass Importer: [`scripts/import-osm.ts`](./scripts/import-osm.ts)
- Hackathon Submission Folder: [`/submission`](./submission)
