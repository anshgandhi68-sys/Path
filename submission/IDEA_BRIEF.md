# RAAHI — Hackathon Idea Brief
**Competition:** Techfest IIT Bombay 2026–27 · Campus to Cloud (AWS)

## 1. The Problem (Bharat Impact)
Across Indian cities and campuses, accessibility is treated as a destination attribute ("this building has a ramp") rather than a **connected pedestrian journey**. A wheelchair user exiting a bus stop or metro gate frequently encounters unexpected footbridge stairs, missing kerb ramps, broken tree-root pavements, or temporary construction blockages along the approach footpath. One unavoidable barrier breaks the entire trip.

## 2. The Innovation: Journey Continuity Engine
RAAHI replaces distance-only routing and naive weighted averaging with a **Hard-Constraint Pedestrian Graph Engine**:
- **Hard Barriers Never Averaged Away:** Verified stairs, pinch points narrower than the user's configured width, steep inclines, and broken surfaces are disqualified before soft optimization runs.
- **Honest Uncertainty:** Unmapped OSM ways stay `UNKNOWN` (never silently marked accessible) and routes explicitly disclose unknown meters or display `"No fully verified accessible route is currently available."`
- **Shared Intelligence Loop:** Street reports via RAAHI Vision (private photo upload + Bedrock/manual triage + duplicate/corroboration checks) flow into City Intelligence, where moderators verify evidence, Tarjan's Bridge analysis exposes single-point-of-failure bottlenecks to hospitals and transit hubs, and recalculated routes reflect ground truth immediately.
