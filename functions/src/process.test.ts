import { test } from "node:test";
import assert from "node:assert/strict";
import { dateKey, validImages, MAX_IMAGES_PER_NOTE } from "./process.js";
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
  const r = await fakeAnalyzer([{ mediaType: "image/jpeg", base64: "" }]);
  assert.ok(isAnalysis(r.analysis));
  assert.equal(isAnalysis({ title: "x" }), false);
});
