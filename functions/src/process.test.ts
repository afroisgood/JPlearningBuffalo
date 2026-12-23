import { test } from "node:test";
import assert from "node:assert/strict";
import { dateKey, failUpdate, noteContent, noteCost, validImages, validText, MAX_IMAGES_PER_NOTE, MAX_TEXT_CHARS } from "./process.js";
import { userText } from "./prompt.js";
import { ANALYSIS_SCHEMA, isAnalysis } from "./schema.js";
import { fakeAnalyzer } from "./fake.js";

test("dateKey uses Taiwan time", () => {
  // 2026-12-16 17:30 UTC is already 2026-12-17 in Taipei (UTC+8).
  assert.equal(dateKey(new Date("2026-12-16T17:30:00Z")), "2026-12-17");
  assert.equal(dateKey(new Date("2026-12-16T15:59:00Z")), "2026-12-16");
});

test("validImages accepts only the note's own folder", () => {
  const ok = [{ path: "users/u1/notes/n1/0.jpg", contentType: "image/jpeg" }];
  assert.deepEqual(validImages(ok, "u1", "n1"), ok);
  assert.equal(validImages([{ path: "users/u2/notes/n1/0.jpg", contentType: "image/jpeg" }], "u1", "n1"), null);
  assert.equal(validImages([{ path: "users/u1/notes/n1/../../x.jpg", contentType: "image/jpeg" }], "u1", "n1"), null);
  assert.equal(validImages([{ path: "users/u1/notes/n1/0.gif", contentType: "image/gif" }], "u1", "n1"), null);
  assert.equal(validImages([], "u1", "n1"), null);
  const tooMany = Array.from({ length: MAX_IMAGES_PER_NOTE + 1 }, (_, i) => ({
    path: `users/u1/notes/n1/${i}.jpg`,
    contentType: "image/jpeg",
  }));
  assert.equal(validImages(tooMany, "u1", "n1"), null);
});

test("validText trims and bounds typed notes", () => {
  assert.equal(validText("  てしまう  "), "てしまう");
  assert.equal(validText("   "), null);
  assert.equal(validText(42), null);
  assert.equal(validText("あ".repeat(MAX_TEXT_CHARS)), "あ".repeat(MAX_TEXT_CHARS));
  assert.equal(validText("あ".repeat(MAX_TEXT_CHARS + 1)), null);
});

test("userText wraps typed notes in <note> tags", () => {
  const typed = userText({ imageCount: 0, text: "〜てしまう\n宿題を忘れてしまった" }, "第12課");
  assert.match(typed, /<note>\n〜てしまう\n宿題を忘れてしまった\n<\/note>/);
  assert.match(typed, /「第12課」/);
  assert.match(userText({ imageCount: 3 }, undefined), /共有 3 張照片/);
});

test("schema objects are strict and list every property as required", () => {
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    const n = node as Record<string, unknown>;
    if (n.type === "object") {
      assert.equal(n.additionalProperties, false);
      assert.deepEqual(
        [...(n.required as string[])].sort(),
        Object.keys(n.properties as object).sort(),
      );
    }
    Object.values(n).forEach(walk);
  };
  walk(ANALYSIS_SCHEMA);
});

test("fake analysis matches the stored shape", async () => {
  const r = await fakeAnalyzer({ images: [{ mediaType: "image/jpeg", base64: "" }] });
  assert.ok(isAnalysis(r.analysis));
  assert.equal(isAnalysis({ title: "x" }), false);
});

test("describeError explains Claude API failures", async () => {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const { describeError, AnalysisError } = await import("./claude.js");
  const body = (type: string, message: string) => ({ type: "error", error: { type, message } });
  const gen = (status: number, type: string, message: string) =>
    Anthropic.APIError.generate(status, body(type, message), undefined, new Headers());

  assert.match(describeError(gen(401, "authentication_error", "invalid x-api-key")), /金鑰無效/);
  assert.match(
    describeError(gen(400, "invalid_request_error", "Your credit balance is too low to access the Anthropic API.")),
    /餘額不足/,
  );
  assert.match(describeError(gen(429, "rate_limit_error", "slow down")), /使用量暫時過多/);
  assert.match(describeError(gen(529, "overloaded_error", "Overloaded")), /暫時無法使用/);
  const bad = describeError(gen(400, "invalid_request_error", "output_config.format: schema too complex"));
  assert.match(bad, /Claude 回傳錯誤（400）/);
  assert.match(bad, /schema too complex/);
  assert.equal(describeError(new AnalysisError("自訂訊息")), "自訂訊息");
  assert.match(describeError(new Error("boom")), /分析時發生錯誤：boom/);
});

test("noteContent takes photos, text or both", () => {
  const img = [{ path: "users/u1/notes/n1/0.jpg", contentType: "image/jpeg" }];
  const photos = noteContent({ images: img }, "u1", "n1");
  assert.deepEqual(photos, { images: img, text: null });
  const typed = noteContent({ text: "  〜てしまう " }, "u1", "n1");
  assert.deepEqual(typed, { images: [], text: "〜てしまう" });
  const both = noteContent({ images: img, text: "補充" }, "u1", "n1");
  assert.deepEqual(both, { images: img, text: "補充" });

  assert.ok("error" in noteContent({}, "u1", "n1"));
  assert.ok("error" in noteContent({ images: [], text: "   " }, "u1", "n1"));
  assert.ok("error" in noteContent({ images: img, text: "あ".repeat(MAX_TEXT_CHARS + 1) }, "u1", "n1"));
  assert.ok("error" in noteContent({ images: [{ path: "users/u2/notes/n1/0.jpg", contentType: "image/jpeg" }] }, "u1", "n1"));
});

test("noteCost: photos one each, text alone one, text with photos free", () => {
  const img = { path: "p", contentType: "image/jpeg" };
  assert.equal(noteCost({ images: [img, img], text: null }), 2);
  assert.equal(noteCost({ images: [img, img], text: "補充" }), 2);
  assert.equal(noteCost({ images: [], text: "筆記" }), 1);
});

test("userText sends typed text along with photos", () => {
  const both = userText({ imageCount: 2, text: "老師說的重點" }, undefined);
  assert.match(both, /共有 2 張照片/);
  assert.match(both, /<note>\n老師說的重點\n<\/note>/);
});

test("failUpdate keeps the old analysis when a re-analysis fails", () => {
  assert.deepEqual(failUpdate(false, "limit", "上限"), { status: "error", errorCode: "limit", errorMessage: "上限" });
  assert.deepEqual(failUpdate(true, "limit", "上限"), { status: "done", reanalyzeError: { code: "limit", message: "上限" } });
});
