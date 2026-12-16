import Anthropic from "@anthropic-ai/sdk";
import { ANALYSIS_SCHEMA, isAnalysis, type Analysis } from "./schema.js";
import { SYSTEM_PROMPT, userText } from "./prompt.js";

export const MODEL = "claude-sonnet-5-5";

export interface NoteImage {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
}

export interface AnalyzeResult {
  analysis: Analysis;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** Thrown for failures whose message is safe to show the user. */
export class AnalysisError extends Error {}

export type Analyzer = (images: NoteImage[], title?: string) => Promise<AnalyzeResult>;

export function createClaudeAnalyzer(apiKey: string): Analyzer {
  const client = new Anthropic({ apiKey });

  return async (images, title) => {
    const content: Anthropic.Beta.BetaContentBlockParam[] = images.map((img) => ({
      type: "image",
      source: { type: "base64", media_type: img.mediaType, data: img.base64 },
    }));
    content.push({ type: "text", text: userText(images.length, title) });

    const message = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 32000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: {
          effort: "medium",
          format: { type: "json_schema", schema: ANALYSIS_SCHEMA },
        },
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content }],
      })
      .finalMessage();

    if (message.stop_reason === "refusal") {
      throw new AnalysisError("AI 拒絕分析這些照片，請確認照片內容是學習筆記。");
    }
    if (message.stop_reason === "max_tokens") {
      throw new AnalysisError("筆記內容太長，分析被截斷。請減少照片張數後重試。");
    }

    const text = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new AnalysisError("AI 回傳的格式有誤，請重試。");
    }
    if (!isAnalysis(parsed)) {
      throw new AnalysisError("AI 回傳的格式有誤，請重試。");
    }

    return {
      analysis: parsed,
      model: message.model,
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
    };
  };
}
