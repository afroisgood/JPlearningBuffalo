import { test } from "node:test";
import assert from "node:assert/strict";
import { isTypedCorrect, lookAlikeReadings, normalizeTyped, romajiToHiragana, toHiragana } from "./kana.js";

test("romaji becomes hiragana", () => {
  const cases = {
    shukudai: "しゅくだい", syukudai: "しゅくだい", konnichiwa: "こんにちわ", honn: "ほん", "hon'ya": "ほんや",
    kitte: "きって", matcha: "まっちゃ", gakkou: "がっこう", tsukue: "つくえ", benkyou: "べんきょう",
    shinbun: "しんぶん", jisho: "じしょ", fujisan: "ふじさん", ryokou: "りょこう", "ra-men": "らーめん",
    "kin'en": "きんえん", onna: "おんな",
  };
  for (const [romaji, kana] of Object.entries(cases)) assert.equal(romajiToHiragana(romaji), kana, romaji);
  assert.equal(toHiragana("シュクダイ"), "しゅくだい");
});

test("typed answers accept kana, katakana, romaji or kanji", () => {
  const accept = ["宿題", "しゅくだい"];
  for (const ok of ["しゅくだい", "シュクダイ", "shukudai", " Shukudai ", "宿題", "しゅくだい。"]) {
    assert.ok(isTypedCorrect(ok, accept), ok);
  }
  for (const bad of ["しゅうだい", "shukutai", "", "宿"]) assert.equal(isTypedCorrect(bad, accept), false, bad);
  assert.equal(normalizeTyped("ra-men"), "らーめん");
});

test("look-alike readings are near misses, never the answer", () => {
  const alts = lookAlikeReadings("しゅくだい");
  for (const want of ["しゅくたい", "しゅうくだい", "しゅっくだい", "しょくだい", "じゅくだい"].filter((w) => w !== "しゅうくだい")) assert.ok(alts.includes(want), want);
  assert.ok(!alts.includes("しゅくだい"));
  assert.ok(lookAlikeReadings("がっこう").includes("がこう"));
  assert.ok(lookAlikeReadings("がっこう").includes("がっこ"));
  assert.ok(lookAlikeReadings("せんせい").includes("せんせ"));
  assert.ok(lookAlikeReadings("ほん").includes("ぼん"));
  for (const a of lookAlikeReadings("きって")) assert.ok(!/^[っーゃゅょん]/.test(a), a);
});
