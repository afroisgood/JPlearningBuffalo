// Furigana markup: ｜漢字《かんじ》. Plain-text helpers shared by the UI and tests.

export const RUBY = /｜([^｜《》\n]+)《([^《》\n]+)》/g;

/** Removes the reading marks: ｜食《た》べる → 食べる. */
export function stripRuby(text) {
  return (text ?? "").replace(RUBY, "$1");
}

/** Replaces each marked word with its reading: ｜食《た》べる → たべる. */
export function rubyReading(text) {
  return (text ?? "").replace(RUBY, "$2");
}

/** For comparing answers: no reading marks, spaces or punctuation. */
export function normalizeJa(text) {
  return stripRuby(text).replace(/[\s　。、．，,.!！?？「」『』〜~・…]/g, "");
}
