# RAAHI — AWS Build Summary (`ap-south-1`)

## Architecture Overview
- **Frontend & SSR:** Next.js App Router + TypeScript + Tailwind CSS + MapLibre GL JS, ready for **AWS Amplify Hosting** (`amplify.yml`).
- **Backend & Compute:** Versioned `/api/v1/*` REST APIs with Zod validation, sliding-window rate limiting, and HMAC/Cognito RBAC.
- **Storage & Database:** Economical bounded-pilot design using a versioned S3 pedestrian graph artifact + **Amazon DynamoDB** (on-demand) + private **Amazon S3** bucket (`BlockPublicAccess.BLOCK_ALL`, SSE-S3, 90-day lifecycle) via AWS CDK (`infra/lib/raahi-stack.ts`).
- **Authentication:** **Amazon Cognito** User Pool (`admin` & `moderator` groups) with server-side RBAC on all `/city/*` pages and `/api/v1/admin/*` endpoints.
- **AI Computer Vision:** Interchangeable `VisionAnalyzerAdapter` targeting **Amazon Bedrock** (`ap-south-1`) with explicit, non-fabricated manual fallback when Bedrock is disabled or unavailable.
- **Cost Discipline:** Estimated pilot cost ~$0.00–$3.00/month within AWS Free Tier, protected by an AWS Budgets `$5/month` threshold in CDK.
