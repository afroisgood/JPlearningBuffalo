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

/** A message the user can act on, for any failure during analysis. */
export function describeError(err: unknown): string {
  if (err instanceof AnalysisError) return err.message;
  if (err instanceof Anthropic.AuthenticationError) {
    return "Claude API 金鑰無效或已作廢，請管理員重新設定金鑰。";
  }
  if (err instanceof Anthropic.PermissionDeniedError) {
    return "這把 Claude API 金鑰沒有使用權限，請管理員檢查 Anthropic 帳戶。";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Claude 使用量暫時過多，請過幾分鐘再按「重新分析」。";
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return "連不上 Claude 服務，請稍後再按「重新分析」。";
  }
  if (err instanceof Anthropic.APIError) {
    const msg = err.apiMessage ?? err.message;
    if (/credit balance/i.test(msg)) {
      return "Anthropic 帳戶餘額不足，請管理員到 console.anthropic.com 儲值。";
    }
    if (err.status !== undefined && err.status >= 500) {
      return "Claude 服務暫時無法使用，請稍後再按「重新分析」。";
    }
    return `Claude 回傳錯誤（${err.status ?? "?"}）：${msg.slice(0, 300)}`;
  }
  const detail = err instanceof Error ? err.message : String(err);
  return `分析時發生錯誤：${detail.slice(0, 300)}`;
}

/** What a note holds: photos, text the user typed, or both. */
export interface NoteInput {
  images: NoteImage[];
  text?: string;
}

export type Analyzer = (input: NoteInput, title?: string) => Promise<AnalyzeResult>;

export function createClaudeAnalyzer(apiKey: string): Analyzer {
  const client = new Anthropic({ apiKey });

  return async ({ images, text }, title) => {
    const content: Anthropic.Beta.BetaContentBlockParam[] = images.map((img) => ({
      type: "image",
      source: { type: "base64", media_type: img.mediaType, data: img.base64 },
    }));
    content.push({ type: "text", text: userText({ imageCount: images.length, text }, title) });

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
      throw new AnalysisError(
        images.length ? "AI 拒絕分析這些照片，請確認照片內容是學習筆記。" : "AI 拒絕分析這段文字，請確認內容是學習筆記。",
      );
    }
    if (message.stop_reason === "max_tokens") {
      throw new AnalysisError(
        images.length ? "筆記內容太長，分析被截斷。請減少照片張數後重試。" : "筆記內容太長，分析被截斷。請分成幾篇較短的筆記。",
      );
    }

    const reply = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    let parsed: unknown;
    try {
      parsed = JSON.parse(reply);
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
