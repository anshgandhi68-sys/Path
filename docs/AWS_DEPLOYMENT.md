# RAAHI — AWS Deployment & Cost Verification (`ap-south-1`)

## 1. Preferred Region & Services
- **Primary Region:** `ap-south-1` (Mumbai) — closest AWS region to Indian pilot users and IIT Bombay.
- **Proposed Stack (Infrastructure as Code in `/infra/` via AWS CDK TypeScript):**
  - **AWS Amplify Hosting:** Next.js SSR + Static frontend.
  - **Amazon API Gateway (HTTP API) + AWS Lambda:** Backend handlers if deployed decoupled, or Amplify SSR compute.
  - **Amazon DynamoDB (On-Demand):** Tables for `reports`, `observations`, `verifications`, `interventions`, `audit_logs`, `profiles`.
  - **Amazon S3 (Private):** Evidence uploads (`SSE-S3`, `BlockPublicAccess=ALL`, 90-day lifecycle configurable) + versioned graph artifact.
  - **Amazon Cognito User Pool:** Admin & Moderator authentication with MFA-ready roles.
  - **Amazon Bedrock (`ap-south-1`):** Optional multimodal vision triage (e.g., Anthropic Claude / Amazon Nova Vision subject to account model-access enablement in `ap-south-1`).
  - **Amazon CloudWatch + AWS Budgets:** Structured logs & zero-surprise billing alarm (`$5 USD` threshold).

## 2. Estimated Monthly Pilot Cost (Hackathon / Low-Traffic Pilot)
| Service | Free Tier / Pricing Basis | Estimated Pilot Cost |
|---|---|---|
| AWS Amplify Hosting | 1,000 build mins/mo, 15 GB served free (12 mo) | $0.00 – $1.50/mo |
| Amazon DynamoDB (On-Demand) | 25 GB storage + 25 WCU/RCU equivalent free | $0.00/mo (within free tier) |
| Amazon S3 (Private Evidence) | 5 GB storage, 20k GET, 2k PUT free (12 mo) | $0.00 – $0.25/mo |
| Amazon Cognito | 50,000 MAUs free (Essentials/Lite tier) | $0.00/mo |
| AWS Lambda + API Gateway | 1M requests/mo free (Lambda permanent) | $0.00 – $0.50/mo |
| Amazon Bedrock (Optional) | Pay-per-token (~$0.001–$0.004 per image) | $0.00 if manual fallback; ~$1/1,000 images |
| **Total Estimated Pilot Cost** | **With AWS Budget Alert at $5/mo** | **~$0.00 – $3.00/mo** |

## 3. Pre-Deployment Checklist (Requires User Approval)
1. Install & authenticate `aws` CLI (`aws sts get-caller-identity`).
2. Verify Bedrock model access in `ap-south-1`.
3. Create AWS Budget Alert (`$5/mo`).
4. Deploy CDK stack: `cd infra && npx cdk deploy --all`.
5. Configure Amplify environment variables (`RAAHI_STORAGE_BACKEND=aws`, `RAAHI_S3_BUCKET`, `RAAHI_DDB_TABLE`, `COGNITO_USER_POOL_ID`, `RAAHI_SESSION_SECRET`).
