# RAAHI — Product Requirements Document (PRD)

**Product Name:** RAAHI — The Journey Continuity Engine  
**Tagline:** Every journey should be possible.  
**Category:** Accessibility Intelligence & Adaptive Pedestrian Navigation  
**Competition Context:** Techfest IIT Bombay 2026–27 · Campus to Cloud Hackathon (Sponsored by AWS)  

---

## 1. Problem Statement
A destination is not accessible if a person cannot complete the pedestrian journey required to reach it. Traditional navigation maps optimize for shortest distance or vehicle travel time while ignoring step-free continuity, missing kerb ramps, broken surfaces, narrow passages, and temporary obstructions.

A single unavoidable barrier (such as a three-step staircase or a blocked kerb transition) renders an entire path unusable for a manual or powered wheelchair user. Averaging segment scores masks critical barriers.

## 2. Core Differentiator
RAAHI models pedestrian infrastructure as a **connected accessibility graph** and evaluates **journey continuity** end-to-end against user-configured mobility profiles:
- **Hard feasibility constraints** eliminate or flag incompatible barriers (stairs, insufficient width, excessive incline, verified blockages).
- **Unknown-data transparency** prevents unmapped segments from silently being treated as accessible.
- **Evidence provenance & expiry** ensure temporary blockages expire when validity windows lapse and observations carry traceable verification status.

## 3. Connected Products (Shared Graph)
1. **RAAHI Navigate (`/navigate`):** Profile-aware pedestrian routing, multi-route comparison, segment-level evidence inspection, unknown-data disclosure, and instant obstacle reporting + recalculation.
2. **RAAHI Vision (`/report`, `/survey`, `/evidence`):** Camera/photo capture, GPS/map attachment, structured physical measurements (`UNKNOWN` permitted), interchangeable AI visual triage adapter (Amazon Bedrock with honest manual fallback), and community/admin verification tracking.
3. **RAAHI City Intelligence (`/city`):** Pedestrian network map across 6 standardized segment states, evidence review & deduplication queue, graph bottleneck / articulation-point analysis, explainable infrastructure prioritization, and evidence-gated intervention resolution tracking.

## 4. MVP Mobility Profiles
| Profile | Hard Constraints Evaluated | Soft Optimization Factors |
|---|---|---|
| **Manual Wheelchair** | No stairs (`stepsPresent=false`), usable width `>= 0.90m` (configurable), incline `<= 8.3%` (1:12 target, configurable), flush/ramped kerb transition, no verified barrier/active blockage | Surface smoothness, distance, verified coverage, data freshness |
| **Powered Wheelchair** | No stairs (`stepsPresent=false`), usable width `>= 1.00m` (configurable), incline `<= 10%` (configurable), kerb ramp available, turning/crossing suitability, no verified barrier | Surface suitability, gradient comfort, verified coverage, distance |
| **Limited-Mobility Pedestrian** | Configurable stair tolerance (default avoid stairs), incline `<= 12%`, resting/crossing suitability, no active severe blockage | Walking distance, surface evenness, verified coverage, freshness |

> **Source & Assumptions:** Baseline dimensional thresholds reference *Harmonised Guidelines and Standards for Universal Accessibility in India (CPWD, 2021)* (minimum unobstructed footpath width 1.5m–1.8m ideal, 0.9m absolute minimum clear passage; 1:12 / 8.33% maximum ramp gradient). All thresholds are user-configurable in `/profile`.

## 5. Standardized Segment States
- `VERIFIED_ACCESSIBLE`
- `VERIFIED_BARRIER`
- `REPORTED_UNVERIFIED`
- `UNKNOWN`
- `STALE`
- `TEMPORARILY_BLOCKED`

**Rule:** Missing data (`UNKNOWN`) must never silently become `VERIFIED_ACCESSIBLE`. RAAHI never guarantees physical safety.
