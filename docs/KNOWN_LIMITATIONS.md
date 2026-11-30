# RAAHI — Known Limitations & Honest Engineering Boundaries

1. **Pilot Geographic Scope:** The shipped demonstration graph covers a bounded pilot area (IIT Bombay Powai Campus & Approach Corridors). It does not claim city-wide or nationwide Mumbai footpath coverage.
2. **Synthetic Demonstration vs. Live Field Audits:** Until local field surveys are collected and verified by human moderators, preloaded routes use explicitly labelled `synthetic_demo` data (`DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION`).
3. **No Safety Guarantee:** Street conditions in Indian cities change rapidly (construction, parked vehicles, monsoon waterlogging). RAAHI provides evidence-backed guidance, never a guarantee of physical safety.
4. **AI Computer Vision Boundaries:** Multimodal AI suggestions cannot measure exact ramp incline percentages or true pathway widths in centimeters from uncalibrated monocular photographs, nor can they certify invisible kerb transitions. Human measurement or moderation is always required.
5. **Map Tile Infrastructure:** Development mode uses an offline-resilient GeoJSON campus map inside MapLibre GL JS; production deployment requires configuring a licensed tile style (`NEXT_PUBLIC_TILE_STYLE_URL` such as Amazon Location Service or MapTiler).
6. **Local Persistence vs. Multi-Region AWS:** When running locally without AWS credentials, persistence uses atomic file storage (`.raahi-data/raahi-db.json`). Switching to DynamoDB/S3 requires deploying `/infra/` with explicit user approval.
