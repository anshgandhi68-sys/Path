import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import type {
  BarrierCategory,
  VisionAnalysisSuggestion,
} from "@/lib/types/raahi";
import { BARRIER_CATEGORIES } from "@/lib/types/raahi";
import type { AllowedImageMime } from "@/lib/security/upload-security";

export interface VisionAnalyzeInput {
  imageBytes: Uint8Array;
  mimeType: AllowedImageMime;
  userHintCategory?: BarrierCategory;
  segmentName?: string;
}

export interface VisionAnalyzerAdapter {
  readonly name: string;
  analyze(input: VisionAnalyzeInput): Promise<VisionAnalysisSuggestion>;
}

const STANDARD_LIMITATIONS =
  "AI triage cannot measure exact ramp incline %, exact pathway width in meters without a physical reference scale, or hidden kerb heights. Never certify a street from one photo.";

function buildVerificationQuestions(
  category?: BarrierCategory | null
): string[] {
  const base = [
    "Is a continuous unobstructed passage of at least 0.90m available beside or around this feature?",
    "Is this condition permanent infrastructure or a temporary movable obstruction?",
  ];
  if (category === "stairs" || category === "missing_kerb_ramp") {
    base.push("Is there an adjacent kerb ramp or step-free bypass within 25 meters?");
  } else if (category === "steep_ramp") {
    base.push("Has the ramp gradient been measured physically with an inclinometer or level?");
  }
  return base;
}

export class ManualFallbackVisionAdapter implements VisionAnalyzerAdapter {
  readonly name = "manual-verification-fallback";

  async analyze(input: VisionAnalyzeInput): Promise<VisionAnalysisSuggestion> {
    return {
      provider: "manual_fallback",
      status: "AI_UNAVAILABLE",
      modelName: "manual-human-triage (Bedrock disabled or unavailable)",
      processingTimestamp: new Date().toISOString(),
      suggestedCategory: input.userHintCategory ?? null,
      visibleObstacleDescription:
        "Automated visual triage is currently unavailable. Photograph stored securely for human moderator verification.",
      detectionConfidence: null, // Never fabricate fake AI confidence scores
      identifiedRegionHint: null,
      potentialSeverity: "unknown",
      questionsForHumanVerification: buildVerificationQuestions(
        input.userHintCategory
      ),
      limitationsNote: STANDARD_LIMITATIONS,
    };
  }
}

export class BedrockVisionAdapter implements VisionAnalyzerAdapter {
  readonly name = "amazon-bedrock-multimodal";
  private readonly region: string;
  private readonly modelId: string;
  private readonly fallback = new ManualFallbackVisionAdapter();

  constructor(
    region = process.env.AWS_REGION || "ap-south-1",
    modelId = process.env.RAAHI_BEDROCK_MODEL_ID ||
      "anthropic.claude-3-haiku-20240307-v1:0"
  ) {
    this.region = region;
    this.modelId = modelId;
  }

  async analyze(input: VisionAnalyzeInput): Promise<VisionAnalysisSuggestion> {
    if (process.env.RAAHI_ENABLE_BEDROCK !== "true") {
      return this.fallback.analyze(input);
    }

    try {
      const client = new BedrockRuntimeClient({ region: this.region });
      const format =
        input.mimeType === "image/png"
          ? "png"
          : input.mimeType === "image/webp"
          ? "webp"
          : "jpeg";

      const prompt = `You are RAAHI Vision, an assistive street-accessibility triage model.
Inspect this pedestrian photo${input.segmentName ? ` from "${input.segmentName}"` : ""}.
Respond ONLY with strict JSON matching:
{
  "suggestedCategory": one of ${JSON.stringify(BARRIER_CATEGORIES)} or null,
  "visibleObstacleDescription": "concise factual description of visible obstacles/surface/stairs/ramp",
  "detectionConfidence": number between 0 and 1,
  "identifiedRegionHint": "short phrase locating obstacle in frame",
  "potentialSeverity": "critical" | "moderate" | "advisory",
  "questionsForHumanVerification": ["2-3 specific questions for human moderator"]
}
Never infer exact ramp gradient %, exact width in meters, or certify accessibility.`;

      const command = new ConverseCommand({
        modelId: this.modelId,
        messages: [
          {
            role: "user",
            content: [
              { text: prompt },
              {
                image: {
                  format,
                  source: { bytes: input.imageBytes },
                },
              },
            ],
          },
        ],
        inferenceConfig: { maxTokens: 450, temperature: 0.1 },
      });

      const response = await client.send(command);
      const textOut =
        response.output?.message?.content?.find((b) => "text" in b)?.text ?? "";
      const jsonMatch = textOut.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return this.fallback.analyze(input);
      }

      const parsed = JSON.parse(jsonMatch[0]) as {
        suggestedCategory?: BarrierCategory | null;
        visibleObstacleDescription?: string;
        detectionConfidence?: number;
        identifiedRegionHint?: string | null;
        potentialSeverity?: "critical" | "moderate" | "advisory";
        questionsForHumanVerification?: string[];
      };

      const validCategory =
        parsed.suggestedCategory &&
        BARRIER_CATEGORIES.includes(parsed.suggestedCategory)
          ? parsed.suggestedCategory
          : null;

      return {
        provider: "bedrock",
        status: "COMPLETED",
        modelName: `${this.modelId} (${this.region})`,
        processingTimestamp: new Date().toISOString(),
        suggestedCategory: validCategory,
        visibleObstacleDescription:
          parsed.visibleObstacleDescription ||
          "Visual triage completed; see attached image for details.",
        detectionConfidence:
          typeof parsed.detectionConfidence === "number"
            ? Math.max(0, Math.min(1, parsed.detectionConfidence))
            : null,
        identifiedRegionHint: parsed.identifiedRegionHint ?? null,
        potentialSeverity: parsed.potentialSeverity ?? "advisory",
        questionsForHumanVerification:
          parsed.questionsForHumanVerification?.length
            ? parsed.questionsForHumanVerification
            : buildVerificationQuestions(validCategory),
        limitationsNote: STANDARD_LIMITATIONS,
      };
    } catch {
      // Honest fallback when Bedrock credentials/region/quota are unavailable
      return this.fallback.analyze(input);
    }
  }
}

export function getVisionAdapter(): VisionAnalyzerAdapter {
  if (process.env.RAAHI_ENABLE_BEDROCK === "true") {
    return new BedrockVisionAdapter();
  }
  return new ManualFallbackVisionAdapter();
}
