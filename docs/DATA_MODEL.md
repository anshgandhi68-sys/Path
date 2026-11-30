# RAAHI — Data Model & Schemas

## 1. Graph Node (`GRAPH_NODE`)
- `nodeId`: string (unique node identifier)
- `label`: string (optional landmark name, e.g., `"IITB Main Gate"`)
- `coordinates`: `[longitude: number, latitude: number]` (WGS84)
- `nodeType`: `"intersection" | "junction" | "crossing_entry" | "crossing_exit" | "ramp_connection" | "sidewalk_endpoint" | "connector"`
- `connectedSegmentIds`: `string[]`
- `isEssentialDestination`: `boolean`
- `destinationCategory`: `"hospital" | "transit" | "academic" | "hostel" | "market" | "none"`
- `graphVersion`: `string`

## 2. Graph Segment (`GRAPH_SEGMENT`)
- `segmentId`: `string`
- `osmWayId`: `string | null`
- `name`: `string`
- `geometry`: GeoJSON `LineString` (`[lng, lat][]`)
- `segmentLength`: `number` (meters, computed via Haversine)
- `pedestrianPathType`: `"sidewalk" | "footway" | "crossing" | "ramp" | "stairs" | "connector" | "shared_street"`
- `sidewalkAvailability`: `"both" | "left" | "right" | "none" | "unknown"`
- `surface`: `"paved" | "concrete" | "asphalt" | "paving_stones" | "unpaved" | "gravel" | "cobblestone" | "broken" | "unknown"`
- `smoothness`: `"excellent" | "good" | "intermediate" | "bad" | "very_bad" | "unknown"`
- `measuredWidth`: `number | null` (meters; null when unmeasured — never fabricated)
- `estimatedWidth`: `number | null` (meters; strictly separated from `measuredWidth`)
- `measuredIncline`: `number | null` (percentage gradient; positive = uphill in forward direction)
- `stepsPresent`: `"yes" | "no" | "unknown"`
- `stepCount`: `number | null`
- `kerbType`: `"flush" | "lowered" | "raised" | "unknown"`
- `kerbRampAvailable`: `"yes" | "no" | "unknown"`
- `crossingType`: `"marked_signal" | "zebra" | "unmarked" | "none" | "unknown"`
- `tactilePaving`: `"yes" | "no" | "unknown"`
- `obstructionStatus`: `"clear" | "temporarily_blocked" | "permanent_barrier" | "unknown"`
- `obstructionExpiresAt`: `string | null` (ISO-8601 timestamp for temporary obstructions)
- `lastObservedAt`: `string | null` (ISO-8601)
- `sourceType`: `"field_audit" | "osm_import" | "synthetic_demo" | "community_report"`
- `datasetScope`: `"synthetic_demo" | "field_observation"`
- `verificationStatus`: `"VERIFIED_ACCESSIBLE" | "VERIFIED_BARRIER" | "REPORTED_UNVERIFIED" | "UNKNOWN" | "STALE" | "TEMPORARILY_BLOCKED"`
- `evidenceConfidence`: `number` (`0..1`, documented deterministic formula)
- `observationIds`: `string[]`
- `graphVersion`: `string`

## 3. Observation & Evidence (`OBSERVATION`)
- `observationId`, `segmentId`, `contributorIdOrAnonymousSource` (hashed/pseudonymized), `coordinates`, `direction`, `observationTimestamp`, `evidenceType` (`"photo_report" | "field_survey" | "admin_inspection"`), `imageReference` (private key only), `structuredMeasurement`, `verificationStatus` (`"SUBMITTED" | "UNDER_REVIEW" | "COMMUNITY_CORROBORATED" | "VERIFIED" | "REJECTED" | "EXPIRED"`), `reviewTimestamp`, `sourceConfidence`, `aiSuggestion` (kept strictly separate from verified fields), `datasetScope`.

## 4. Barrier Report (`BARRIER_REPORT`)
- `reportId`, `segmentId`, `category`, `description`, `location`, `imageKey` (private), `contributorFingerprintHash` (for duplicate/corroboration integrity), `duplicateOfReportId`, `corroborationCount`, `isTemporary`, `expiresAt`, `createdAt`, `status`, `aiAnalysis`, `datasetScope`.

## 5. Verification (`VERIFICATION`)
- `verificationId`, `reportId`, `administratorId`, `decision` (`"VERIFIED" | "REJECTED" | "NEEDS_MORE_EVIDENCE"`), `notes`, `appliedSegmentState`, `timestamp`.

## 6. Mobility Profile (`MOBILITY_PROFILE`)
- `profileId`, `userId`, `profileType` (`"manual_wheelchair" | "powered_wheelchair" | "limited_mobility"`), `configurableConstraints` (`maxInclinePct`, `minWidthMeters`, `allowStairs`, `requireKerbRamp`, `maxAcceptableWalkingMeters`, `allowUnknownSegments`, `avoidCobblestone`), `updatedAt`.

## 7. Intervention (`INTERVENTION`)
- `interventionId`, `segmentId`, `priorityScore`, `priorityBreakdown` (explicit factor weights & values), `assignedStatus` (`"ASSIGNED" | "ACKNOWLEDGED" | "IN_PROGRESS" | "EVIDENCE_SUBMITTED" | "UNDER_VERIFICATION" | "RESOLVED" | "REOPENED"`), `assignedTo`, `evidenceReferences`, `createdAt`, `updatedAt`.

## 8. Audit Log (`AUDIT_LOG`)
- `auditId`, `actorId`, `actorRole`, `action`, `resourceType`, `resourceId`, `details`, `timestamp`.

> **Data Minimization:** RAAHI does not persist personal route history (`origin`/`destination` queries) by default; `ROUTE_REQUEST` telemetry stores only anonymized aggregate request IDs, profile type, and timestamp when explicitly needed for diagnostics.
