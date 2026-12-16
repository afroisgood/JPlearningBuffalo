// Kana helpers for typed answers and look-alike reading choices.

import { normalizeJa } from "./ruby.js";

/** Hiragana → katakana. */
export function toKatakana(text) {
  return (text ?? "").replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

/** Katakana → hiragana (ー and other characters are kept). */
export function toHiragana(text) {
  return (text ?? "").replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

// Romaji syllables, longest first when matching.
const ROMAJI = {
  a: "あ", i: "い", u: "う", e: "え", o: "お",
  ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ",
  sa: "さ", si: "し", shi: "し", su: "す", se: "せ", so: "そ",
  ta: "た", ti: "ち", chi: "ち", tu: "つ", tsu: "つ", te: "て", to: "と",
  na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の",
  ha: "は", hi: "ひ", hu: "ふ", fu: "ふ", he: "へ", ho: "ほ",
  ma: "ま", mi: "み", mu: "む", me: "め", mo: "も",
  ya: "や", yu: "ゆ", yo: "よ",
  ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ",
  wa: "わ", wo: "を",
  ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
  za: "ざ", zi: "じ", ji: "じ", zu: "ず", ze: "ぜ", zo: "ぞ",
  da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど",
  ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ",
  pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
  fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ",
  xa: "ぁ", xi: "ぃ", xu: "ぅ", xe: "ぇ", xo: "ぉ", la: "ぁ", li: "ぃ", lu: "ぅ", le: "ぇ", lo: "ぉ",
  xya: "ゃ", xyu: "ゅ", xyo: "ょ", lya: "ゃ", lyu: "ゅ", lyo: "ょ", xtu: "っ", ltu: "っ", xtsu: "っ",
  "-": "ー",
};
const YOON = { ky: "き", gy: "ぎ", sh: "し", sy: "し", j: "じ", jy: "じ", zy: "じ", ch: "ち", ty: "ち", cy: "ち",
  dy: "ぢ", ny: "に", hy: "ひ", by: "び", py: "ぴ", my: "み", ry: "り" };
for (const [head, kana] of Object.entries(YOON)) {
  ROMAJI[`${head}a`] = `${kana}ゃ`;
  ROMAJI[`${head}u`] = `${kana}ゅ`;
  ROMAJI[`${head}o`] = `${kana}ょ`;
}
ROMAJI.je = "じぇ";
ROMAJI.che = "ちぇ";
ROMAJI.she = "しぇ";

/** Converts romaji (Hepburn or kunrei) to hiragana; other characters pass through. */
export function romajiToHiragana(text) {
  const src = text ?? "";
  const s = src.toLowerCase();
  let out = "";
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const next = s[i + 1] ?? "";
    // ん: "n'", "nn", or n not followed by a vowel or y ("konnichiwa" = こんにちわ).
    if (c === "n" && !/[aiueoy]/.test(next)) {
      const skip = next === "'" || (next === "n" && !/[aiueoy]/.test(s[i + 2] ?? "")) ? 2 : 1;
      out += "ん";
      i += skip;
      continue;
    }
    // Doubled consonant → small っ (kk, tt, tch, ss…).
    if (/[bcdfghjkmpqrstvwxz]/.test(c) && (next === c || (c === "t" && next === "c"))) {
      out += "っ";
      i += 1;
      continue;
    }
    let hit = null;
    for (const len of [4, 3, 2, 1]) {
      const part = s.slice(i, i + len);
      if (ROMAJI[part]) {
        hit = part;
        break;
      }
    }
    if (hit) {
      out += ROMAJI[hit];
      i += hit.length;
    } else {
      out += src[i];
      i += 1;
    }
  }
  return out;
}

/** For comparing typed answers: romaji and katakana become hiragana; spacing and punctuation are ignored. */
export function normalizeTyped(text) {
  return toHiragana(romajiToHiragana(normalizeJa(text ?? "").trim()));
}

/** Whether typed input matches any accepted answer. */
export function isTypedCorrect(input, accept) {
  const got = normalizeTyped(input);
  return !!got && (accept ?? []).some((a) => normalizeTyped(a) === got);
}

// --- Look-alike readings ---------------------------------------------------------

const VOICED = [
  "かが", "きぎ", "くぐ", "けげ", "こご", "さざ", "しじ", "すず", "せぜ", "そぞ",
  "ただ", "てで", "とど", "はばぱ", "ひびぴ", "ふぶぷ", "へべぺ", "ほぼぽ",
];
const ALT = {};
for (const group of VOICED) for (const ch of group) ALT[ch] = [...group].filter((x) => x !== ch);
const SMALL_Y = ["ゃ", "ゅ", "ょ"];
// Kana that commonly take a long vowel (こう, しゅう, せい); used to add or drop one.
const O_ROW = /[おこごそぞとどのほぼぽもよろゅょ]/;
const U_ROW = /[うくぐすずつぬふぶぷむゆる]/;
const E_ROW = /[えけげせぜてでねへべぺめれ]/;
const GEMINATE_OK = /[かきくけこさしすせそたちつてとぱぴぷぺぽ]/;

/**
 * Readings that look and sound like `reading` but are wrong: voicing marks
 * changed (か/が), long vowels added or dropped (しゅく/しゅう), small っ added
 * or dropped, small ゃゅょ swapped, ん dropped.
 */
export function lookAlikeReadings(reading) {
  const r = [...toHiragana(reading ?? "")];
  const out = new Set();
  const add = (chars) => {
    const s = chars.join("");
    if (s && !/^[っーゃゅょん]/.test(s) && !s.includes("っっ") && !s.includes("んん")) out.add(s);
  };
  r.forEach((ch, i) => {
    for (const alt of ALT[ch] ?? []) add([...r.slice(0, i), alt, ...r.slice(i + 1)]);
    if (SMALL_Y.includes(ch)) {
      for (const alt of SMALL_Y.filter((x) => x !== ch)) add([...r.slice(0, i), alt, ...r.slice(i + 1)]);
    }
    if (ch === "っ" || ch === "ん") add([...r.slice(0, i), ...r.slice(i + 1)]);
    if (i > 0 && GEMINATE_OK.test(ch) && !["っ", "ん", "ー"].includes(r[i - 1])) {
      add([...r.slice(0, i), "っ", ...r.slice(i)]);
    }
    // Long vowels: drop an existing う/い, or add one inside the word (not at
    // the end, where it would look like a different word form).
    const nextCh = r[i + 1];
    const inside = nextCh !== undefined && !["ん", "っ", "ー", "ゃ", "ゅ", "ょ"].includes(nextCh);
    if ((O_ROW.test(ch) || U_ROW.test(ch)) && nextCh === "う") add([...r.slice(0, i + 1), ...r.slice(i + 2)]);
    else if (O_ROW.test(ch) && inside) add([...r.slice(0, i + 1), "う", ...r.slice(i + 1)]);
    if (E_ROW.test(ch)) {
      if (nextCh === "い") add([...r.slice(0, i + 1), ...r.slice(i + 2)]);
      else if (inside) add([...r.slice(0, i + 1), "い", ...r.slice(i + 1)]);
    }
  });
  out.delete(r.join(""));
  return [...out];
}
