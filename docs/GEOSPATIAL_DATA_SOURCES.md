# RAAHI — Geospatial Data Sources & Licensing

## 1. Primary Data Sources
1. **OpenStreetMap (OSM) & Overpass API:**
   - Used for pedestrian way geometry (`highway=footway`, `pedestrian`, `path`, `steps`, `living_street`, `residential` with `sidewalk=*`), crossings (`footway=crossing`, `crossing=*`), and existing accessibility tags (`wheelchair`, `surface`, `smoothness`, `width`, `incline`, `kerb`, `tactile_paving`).
   - **License:** Open Database License (ODbL 1.0). Attribution: `© OpenStreetMap contributors`.
   - **API Policy:** Respect Overpass API rate limits (explicit `User-Agent`, timeout <= 25s, bounded campus/neighbourhood bounding box, offline/cached GeoJSON extracts rather than live-polling Overpass on every user page load).
2. **Field Audits & Community Evidence (`field_observation`):**
   - Verified street surveys and geotagged photographs captured via `/survey` and `/report`.
3. **Explicitly Labelled Demonstration Pilot Dataset (`synthetic_demo`):**
   - Bounded pilot network representing **IIT Bombay Powai Campus & Approach Corridors (19.1290°N–19.1385°N, 72.9080°E–72.9205°E)**.
   - Clearly labelled in UI and API responses as `DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION`, kept strictly isolated from field records.
4. **Indian Accessibility Standards Reference:**
   - CPWD *Harmonised Guidelines and Standards for Universal Accessibility in India (2021)* for default gradient (`1:12` / `8.3%`), clear width (`>= 0.90m` minimum / `1.50m` preferred), and kerb ramp expectations.

## 2. Map Tile Provider Policy & Cost Analysis
- **Rule:** Do NOT rely on `tile.openstreetmap.org` public demonstration tiles as production infrastructure (violates OSM Tile Usage Policy for production apps).
- **Configured Architecture:**
  - MapLibre GL JS vector/raster rendering configured via `NEXT_PUBLIC_TILE_STYLE_URL`.
  - **Recommended Production Providers:**
    1. **Amazon Location Service (`ap-south-1`):** Maps API (`EsriLightGrayCanvas` / `HereExplore` / `OpenDataStandardLight`), ~$0.04 per 1,000 map tile requests, native AWS IAM/Cognito auth, zero external vendor contract.
    2. **MapTiler Cloud:** Free tier up to 100,000 map loads/month (requires attribution), paid flex plans above free tier.
    3. **Offline / Self-Contained Pilot Vector Mode (Default Dev & Resilient Fallback):** Renders high-craft local GeoJSON campus footprint, waterbodies, buildings, and pedestrian graph layers directly in MapLibre GL JS without requiring external tile servers when offline or unconfigured!
