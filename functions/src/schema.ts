// Output schema for the note analysis. Sent to Claude as a JSON-schema output
// format, so the response is guaranteed to match it.

export const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
const LEVEL_OR_UNKNOWN = [...JLPT_LEVELS, "不明"];

export type JlptLevel = (typeof JLPT_LEVELS)[number];

export interface Analysis {
  title: string;
  jlptLevels: JlptLevel[];
  warnings: string[];
  transcript: string;
  sections: { heading: string; body: string }[];
  grammar: {
    pattern: string;
    meaning: string;
    connection: string;
    explanation: string;
    jlpt: string;
    examples: { ja: string; zh: string }[];
  }[];
  vocab: {
    word: string;
    reading: string;
    meaning: string;
    partOfSpeech: string;
    jlpt: string;
  }[];
  corrections: { original: string; corrected: string; explanation: string }[];
  quiz: {
    type: "choice" | "fill" | "reorder" | "translate";
    prompt: string;
    choices: string[];
    answer: string;
    explanation: string;
  }[];
}

const str = { type: "string" } as const;

function obj(properties: Record<string, unknown>) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}

export const ANALYSIS_SCHEMA = obj({
  title: str,
  jlptLevels: { type: "array", items: { type: "string", enum: JLPT_LEVELS } },
  warnings: { type: "array", items: str },
  transcript: str,
  sections: { type: "array", items: obj({ heading: str, body: str }) },
  grammar: {
    type: "array",
    items: obj({
      pattern: str,
      meaning: str,
      connection: str,
      explanation: str,
      jlpt: { type: "string", enum: LEVEL_OR_UNKNOWN },
      examples: { type: "array", items: obj({ ja: str, zh: str }) },
    }),
  },
  vocab: {
    type: "array",
    items: obj({
      word: str,
      reading: str,
      meaning: str,
      partOfSpeech: str,
      jlpt: { type: "string", enum: LEVEL_OR_UNKNOWN },
    }),
  },
  corrections: {
    type: "array",
    items: obj({ original: str, corrected: str, explanation: str }),
  },
  quiz: {
    type: "array",
    items: obj({
      type: { type: "string", enum: ["choice", "fill", "reorder", "translate"] },
      prompt: str,
      choices: { type: "array", items: str },
      answer: str,
      explanation: str,
    }),
  },
});

/** Light check that parsed JSON has the top-level shape we store. */
export function isAnalysis(value: unknown): value is Analysis {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.title === "string" &&
    typeof v.transcript === "string" &&
    ["jlptLevels", "warnings", "sections", "grammar", "vocab", "corrections", "quiz"].every(
      (k) => Array.isArray(v[k]),
    )
  );
}
