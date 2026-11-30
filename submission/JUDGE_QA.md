# RAAHI — Judge Q&A Preparation

**Q1: Why not just use Google Maps walking directions or a weighted accessibility score?**  
A: Walking directions ignore stairs, width pinch points, and kerb ramps. Weighted averaging allows a 340m shortcut with 16 steps to beat a 475m step-free route. RAAHI separates hard feasibility constraints from soft costs so one critical barrier disqualifies the path for wheelchair profiles.

**Q2: How do you handle missing data across Indian cities?**  
A: Missing data (`UNKNOWN`) never becomes `VERIFIED_ACCESSIBLE`. Our pilot graph covers a bounded configurable area (IIT Bombay Powai), and unverified OSM imports stay `UNKNOWN` with explicit uncertainty warnings or `"No fully verified accessible route is currently available."`

**Q3: What happens if Amazon Bedrock is unavailable or too expensive?**  
A: `VisionAnalyzerAdapter` cleanly falls back to `ManualFallbackVisionAdapter` (`AI_UNAVAILABLE`, `detectionConfidence: null` — never faking scores), while reporting, moderation, and routing continue uninterrupted.

**Q4: Why didn't you provision a spatial Postgres/RDS cluster for the MVP?**  
A: An idle RDS PostGIS instance costs ~$15–$30/month. Storing our bounded pilot graph as a versioned JSON/GeoJSON artifact in S3/memory with DynamoDB for transactional records keeps pilot costs near $0 within AWS Free Tier while delivering <5ms routing and Tarjan bottleneck queries.
