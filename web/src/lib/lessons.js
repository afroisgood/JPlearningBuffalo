// Builds lesson questions from a note's analysis. Everything comes from data
// the note already has, so lessons cost no extra AI calls.
//
// Question shapes (all serializable, so a missed question can be stored):
//   choice:  { kind, ask, prompt, promptLang, choices[], answer, explanation }
//   match:   { kind, ask, pairs: [{ ja, zh }] }
//   reorder: { kind, ask, prompt, promptLang, pieces[], answer, explanation }
//   type:    { kind, ask, prompt, promptLang, hint, accept[], answer, explanation }
// Text may carry furigana marks (｜漢字《かんじ》).

import { normalizeJa, RUBY, stripRuby } from "./ruby.js";
import { lookAlikeReadings, toHiragana, toKatakana } from "./kana.js";
import { STARTER_GRAMMAR, STARTER_VOCAB } from "./starter.js";

export const LEVELS = [
  { key: "vocab", title: "單字" },
  { key: "grammar", title: "文法" },
  { key: "quiz", title: "綜合測驗" },
];

const MAX_QUESTIONS = 10;
const MAX_VOCAB = 8;
const MAX_GRAMMAR_POINTS = 5;
const MAX_PIECES = 6;

/** Small seeded random generator, so tests and level checks are repeatable. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shuffles reorder pieces so they never come out already in order. */
export function shufflePieces(pieces, rng = Math.random) {
  const answer = pieces.join("");
  for (let i = 0; i < 10; i++) {
    const s = shuffle(pieces, rng);
    if (s.join("") !== answer) return s;
  }
  return [...pieces].reverse();
}

const hasKanji = (s) => /[㐀-䶿一-鿿々]/.test(s ?? "");
const clean = (s) => (s ?? "").trim();

/**
 * Picks up to `n` wrong choices from the candidate lists, in list order
 * (each list shuffled). `value` reads the choice text from a candidate;
 * `reject` drops candidates that would also be right.
 */
function pickDistractors(answer, lists, n, rng, value = (c) => c, reject = () => false) {
  const seen = new Set([normalizeJa(answer)]);
  const out = [];
  if (n <= 0) return out;
  for (const list of lists) {
    for (const c of shuffle(list, rng)) {
      const text = clean(value(c));
      const key = normalizeJa(text);
      if (!key || seen.has(key) || reject(c)) continue;
      seen.add(key);
      out.push(text);
      if (out.length === n) return out;
    }
  }
  return out;
}

function choice(base, { ask, prompt, promptLang, answer, distractors, explanation = "" }, rng) {
  return {
    ...base,
    kind: "choice",
    ask,
    prompt,
    promptLang,
    choices: shuffle([answer, ...distractors], rng),
    answer,
    explanation,
  };
}

// --- Sentence pieces ------------------------------------------------------

const charClass = (ch) => {
  if (/[。、，,．.!！?？「」『』\s　]/.test(ch)) return "P";
  if (/[ぁ-ゟ]/.test(ch)) return "H";
  if (/[゠-ヿｦ-ﾟ]/.test(ch)) return "K";
  if (hasKanji(ch)) return "R";
  return "O";
};

function units(text) {
  const out = [];
  let last = 0;
  const plain = (s) => [...s].forEach((ch) => out.push({ t: ch, c: charClass(ch), ruby: false }));
  for (const m of text.matchAll(RUBY)) {
    plain(text.slice(last, m.index));
    out.push({ t: m[0], c: "R", ruby: true });
    last = m.index + m[0].length;
  }
  plain(text.slice(last));
  return out;
}

/**
 * Splits a Japanese sentence into word-bank pieces (roughly one per phrase),
 * keeping furigana marks. Returns null when it gives fewer than `min` pieces.
 */
export function chunkSentence(text, min = 3) {
  const chunks = [];
  let cur = "";
  let prev = null;
  const push = () => {
    if (cur) chunks.push(cur);
    cur = "";
  };
  const list = units(text ?? "");
  list.forEach((u, i) => {
    if (u.c === "P") {
      push();
      prev = null;
      return;
    }
    // The polite prefix お/ご belongs to the word after it (お茶, ご飯).
    const politePrefix = (t) => t === "お" || t === "ご";
    const startsPrefixed = politePrefix(u.t) && list[i + 1]?.c === "R";
    const split =
      prev &&
      !politePrefix(cur) &&
      (startsPrefixed ||
        u.ruby ||
        (u.c === "R" && prev.c !== "R") ||
        (u.c === "K" && (prev.c === "H" || prev.c === "R")) ||
        ((u.c === "O") !== (prev.c === "O")));
    if (split) push();
    cur += u.t;
    prev = u;
  });
  push();

  // Too many pieces: join the shortest neighbours.
  const len = (s) => normalizeJa(s).length;
  while (chunks.length > MAX_PIECES) {
    let best = 0;
    for (let i = 1; i < chunks.length - 1; i++) {
      if (len(chunks[i]) + len(chunks[i + 1]) < len(chunks[best]) + len(chunks[best + 1])) best = i;
    }
    chunks.splice(best, 2, chunks[best] + chunks[best + 1]);
  }
  return chunks.length >= min ? chunks : null;
}

/**
 * Word-bank pieces for a sentence: its phrases, plus a wrong piece or two
 * from `extras` when the sentence alone has few pieces. Null if unusable.
 */
function wordBank(sentence, extras, rng) {
  const pieces = chunkSentence(sentence, 2);
  if (!pieces) return null;
  const want = wrongPiecesFor(pieces.length);
  const used = new Set(pieces.map(normalizeJa));
  const answerText = normalizeJa(sentence);
  const wrong = pickDistractors("", [extras], want, rng, (c) => c, (c) => used.has(normalizeJa(c)) || answerText.includes(normalizeJa(c)));
  if (pieces.length + wrong.length < 3) return null;
  return shufflePieces([...pieces, ...wrong], rng);
}

/** How many wrong pieces go with a sentence of `n` pieces. */
const wrongPiecesFor = (n) => (n >= 4 ? 0 : n === 3 ? 1 : 2);

/**
 * The pieces (in order) that spell out `answer`, or null. Tries the longest
 * pieces first, so a wrong piece that is a substring is not taken by mistake.
 */
function answerPieces(pieces, answer) {
  const target = normalizeJa(answer);
  const norm = pieces.map(normalizeJa);
  const order = pieces.map((_, i) => i).sort((a, b) => norm[b].length - norm[a].length);
  const used = new Array(pieces.length).fill(false);
  const path = [];
  const walk = (at) => {
    if (at === target.length) return true;
    for (const i of order) {
      if (used[i] || !norm[i] || !target.startsWith(norm[i], at)) continue;
      used[i] = true;
      path.push(i);
      if (walk(at + norm[i].length)) return true;
      used[i] = false;
      path.pop();
    }
    return false;
  };
  return walk(0) ? path : null;
}

/**
 * A sentence-order question with no more wrong pieces than a new one would
 * have. Questions saved in the mistake book before the word bank was fixed
 * can hold dozens of wrong pieces; they are cut back here.
 */
export function trimReorder(q, rng = Math.random) {
  if (q?.kind !== "reorder" || !Array.isArray(q.pieces)) return q;
  const right = answerPieces(q.pieces, q.answer ?? "");
  if (!right) return q;
  const want = wrongPiecesFor(right.length);
  if (q.pieces.length <= right.length + want) return q;
  const keep = new Set(right);
  const rest = shuffle(q.pieces.map((_, i) => i).filter((i) => !keep.has(i)), rng).slice(0, want);
  return { ...q, pieces: [...right, ...rest].map((i) => q.pieces[i]) };
}

/** Phrases from other sentences, used as wrong word-bank pieces. */
function phrasesOf(sentences) {
  return sentences.flatMap((s) => chunkSentence(s, 1) ?? []);
}

/** True when the pieces use exactly the characters of the answer. */
function piecesFit(pieces, answer) {
  const sort = (s) => [...normalizeJa(s)].sort().join("");
  return pieces.length >= 2 && sort(pieces.join("")) === sort(answer);
}

/** Whether a reorder answer (pieces in the chosen order) is right. */
export function isReorderCorrect(chosen, answer) {
  return normalizeJa(chosen.join("")) === normalizeJa(answer);
}

/** Whether a picked choice is right (ignoring furigana and punctuation). */
export function isChoiceCorrect(picked, answer) {
  return normalizeJa(picked) === normalizeJa(answer);
}

// --- Pools ----------------------------------------------------------------

/** Words, grammar and answers from all finished notes, for wrong choices. */
export function buildPool(notes) {
  const pool = { vocab: [], grammar: [], answers: [] };
  for (const n of notes) {
    const a = n.status === "done" ? n.analysis : null;
    if (!a) continue;
    for (const v of a.vocab ?? []) {
      if (clean(v.word) && clean(v.meaning)) pool.vocab.push({ ...v, noteId: n.id });
    }
    for (const g of a.grammar ?? []) {
      if (clean(g.pattern) && clean(g.meaning)) pool.grammar.push({ ...g, noteId: n.id });
    }
    for (const q of a.quiz ?? []) {
      if ((q.type === "fill" || q.type === "choice") && clean(q.answer)) {
        pool.answers.push({ text: q.answer, noteId: n.id });
      }
    }
  }
  return pool;
}

// --- Levels ---------------------------------------------------------------

/** Rough word class from a Chinese part-of-speech label, for picking similar wrong choices. */
export function posKey(label) {
  const p = label ?? "";
  if (/形容動詞|な形/.test(p)) return "na";
  if (/形容詞|い形/.test(p)) return "i";
  if (/動詞/.test(p)) return "verb";
  if (/副詞/.test(p)) return "adv";
  if (/名詞/.test(p)) return "noun";
  return "";
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The sentence with `word` blanked out, or null if the word isn't in it.
 * Works through furigana marks (｜忘《わす》れる matches 忘れる).
 */
export function blankWord(sentence, word) {
  if (!sentence || !word || !stripRuby(sentence).includes(word)) return null;
  const parts = word.match(/[㐀-䶿一-鿿々]+|[^㐀-䶿一-鿿々]+/g) ?? [];
  const pattern = parts
    .map((p) => (hasKanji(p) ? `(?:｜${escapeRe(p)}《[^》]*》|${escapeRe(p)})` : escapeRe(p)))
    .join("");
  const re = new RegExp(pattern);
  return re.test(sentence) ? sentence.replace(re, "＿＿＿") : null;
}

/** Example sentences from the note (with translations when there are any). */
function noteSentences(note) {
  const out = [];
  for (const g of note.analysis.grammar ?? []) {
    for (const e of g.examples ?? []) if (clean(e.ja)) out.push({ ja: clean(e.ja), zh: clean(e.zh) });
  }
  for (const sec of note.analysis.sections ?? []) {
    for (const line of (sec.body ?? "").split("\n")) {
      const ja = line.replace(/^[-・*\s]+/, "").replace(/^例[:：]\s*/, "").trim();
      if (/[ぁ-ゟ]/.test(ja) && ja.length <= 60) out.push({ ja, zh: "" });
    }
  }
  return out;
}

// Words that appear in an example sentence get a fill-in; the rest take these in turn.
const VOCAB_TYPES = ["meaning", "reading", "typeReading", "word"];

function vocabQuestions(note, pool, rng) {
  const seen = new Set();
  const words = [];
  (note.analysis.vocab ?? []).forEach((v, i) => {
    const word = clean(v.word);
    if (!word || !clean(v.meaning) || seen.has(word)) return;
    seen.add(word);
    words.push({ ...v, word, meaning: clean(v.meaning), reading: toHiragana(clean(v.reading)), i });
  });
  if (!words.length) return [];

  const others = pool.vocab.filter((v) => v.noteId !== note.id);
  const sentences = noteSentences(note);
  // How a word sounds, in kana: the reading for kanji words, the word itself otherwise (ケーキ stays katakana).
  const readingOf = (v) => (hasKanji(v.word) ? toHiragana(clean(v.reading)) : clean(v.word));
  const isKatakana = (t) => /^[ァ-ヶー・]+$/.test(t);
  const nearMisses = (t) => lookAlikeReadings(t).map((x) => (isKatakana(t) ? toKatakana(x) : x));
  // Same word class first, so wrong choices look like real candidates.
  const byPos = (v) => {
    const key = posKey(v.partOfSpeech);
    const same = (list) => (key ? list.filter((c) => posKey(c.partOfSpeech) === key) : []);
    return [same(words), same(others), same(STARTER_VOCAB), words, others, STARTER_VOCAB];
  };

  const picked = shuffle(words, rng).slice(0, MAX_VOCAB);
  const fills = new Map();
  for (const v of picked) {
    const s = shuffle(sentences, rng)
      .map((x) => ({ ...x, blanked: blankWord(x.ja, v.word) }))
      .find((x) => x.blanked);
    if (s) fills.set(v.word, s);
  }
  const fillWords = new Set(shuffle([...fills.keys()], rng).slice(0, Math.max(1, Math.round(picked.length / 4))));
  let turn = 0;

  const qs = picked
    .map((v) => {
      const readable = hasKanji(v.word) && v.reading && v.reading !== v.word;
      const kana = readingOf(v) || v.word;
      const fill = fillWords.has(v.word) ? fills.get(v.word) : null;
      let type = fill ? "fill" : VOCAB_TYPES[turn++ % VOCAB_TYPES.length];
      if ((type === "reading" || type === "typeReading") && !readable) type = turn % 2 ? "meaning" : "word";

      const base = { id: `${note.id}_v${v.i}_${type}`, noteId: note.id };
      const explanation = readable ? `${v.word}（${v.reading}）：${v.meaning}` : `${v.word}：${v.meaning}`;
      const lists = byPos(v);

      if (type === "meaning") {
        // Only the kana: with the kanji, a Chinese reader could guess the meaning.
        const homophone = (c) => readingOf(c) === kana && normalizeJa(c.meaning) !== normalizeJa(v.meaning);
        return choice(base, {
          ask: "這個單字是什麼意思？",
          prompt: kana,
          promptLang: "ja",
          answer: v.meaning,
          distractors: pickDistractors(v.meaning, lists, 3, rng, (c) => c.meaning, homophone),
          explanation,
        }, rng);
      }
      if (type === "reading") {
        const near = shuffle(nearMisses(v.reading), rng);
        return choice(base, {
          ask: "這個單字怎麼念？",
          prompt: v.word,
          promptLang: "ja",
          answer: v.reading,
          distractors: pickDistractors(v.reading, [near, ...lists.map((l) => l.map(readingOf))], 3, rng),
          explanation,
        }, rng);
      }
      if (type === "typeReading") {
        return {
          ...base,
          kind: "type",
          ask: "打出這個單字的讀音",
          prompt: v.word,
          promptLang: "ja",
          hint: "用平假名或羅馬拼音輸入，例如 shukudai",
          accept: [v.reading],
          answer: v.reading,
          explanation,
        };
      }
      if (type === "fill") {
        return {
          ...base,
          kind: "type",
          ask: "在空格填入筆記裡的單字",
          prompt: fill.blanked,
          promptLang: "ja",
          hint: [fill.zh, normalizeJa(v.meaning).includes(v.word) ? "" : `意思：${v.meaning}`]
            .filter(Boolean)
            .join("　") || "想想看筆記裡的單字",
          accept: [v.word, v.reading].filter(Boolean),
          answer: readable ? `${v.word}（${v.reading}）` : v.word,
          explanation,
        };
      }
      // "word": from the Chinese meaning, pick how it's said (kana only, no kanji to lean on).
      const sameMeaning = (c) => normalizeJa(c.meaning) === normalizeJa(v.meaning);
      const near = shuffle(nearMisses(kana), rng).slice(0, 1);
      return choice(base, {
        ask: "這個意思的日文怎麼說？",
        prompt: v.meaning,
        promptLang: "zh",
        answer: kana,
        distractors: pickDistractors(
          kana,
          [near, ...lists.map((l) => l.filter((c) => !sameMeaning(c)).map(readingOf))],
          3,
          rng,
        ),
        explanation,
      }, rng);
    })
    .filter((q) => q.kind === "type" || q.choices.length >= 2);

  // One matching round when there are enough words with distinct meanings.
  const pairs = [];
  const meanings = new Set();
  for (const v of shuffle(words, rng)) {
    const key = normalizeJa(v.meaning);
    if (meanings.has(key)) continue;
    meanings.add(key);
    pairs.push({ ja: readingOf(v) || v.word, zh: v.meaning });
    if (pairs.length === 5) break;
  }
  if (pairs.length >= 4 && new Set(pairs.map((p) => p.ja)).size === pairs.length) {
    const match = { id: `${note.id}_match`, noteId: note.id, kind: "match", ask: "把讀音和意思配對", pairs };
    qs.splice(Math.ceil(qs.length / 2), 0, match);
  }
  return qs;
}

function grammarQuestions(note, pool, rng) {
  const points = (note.analysis.grammar ?? [])
    .map((g, i) => ({ ...g, pattern: clean(g.pattern), meaning: clean(g.meaning), i }))
    .filter((g) => g.pattern && g.meaning)
    .slice(0, MAX_GRAMMAR_POINTS);
  if (!points.length) return [];

  const others = pool.grammar.filter((g) => g.noteId !== note.id);
  const sameMeaning = (g) => (c) => normalizeJa(c.meaning) === normalizeJa(g.meaning);
  const extras = [
    ...phrasesOf(points.flatMap((g) => (g.examples ?? []).map((e) => e.ja ?? ""))),
    ...(note.analysis.vocab ?? []).map((v) => clean(v.word)),
  ];
  const qs = [];

  for (const g of points) {
    const base = (type) => ({ id: `${note.id}_g${g.i}_${type}`, noteId: note.id });
    const explanation = `${g.pattern}：${g.meaning}${g.connection ? `（接續：${g.connection}）` : ""}`;
    const toPattern = choice(base("pattern"), {
      ask: "哪一個文法是這個意思？",
      prompt: g.meaning,
      promptLang: "zh",
      answer: g.pattern,
      distractors: pickDistractors(g.pattern, [points, others, STARTER_GRAMMAR], 3, rng, (c) => c.pattern, sameMeaning(g)),
      explanation,
    }, rng);
    const toMeaning = choice(base("meaning"), {
      ask: "這個文法是什麼意思？",
      prompt: g.pattern,
      promptLang: "ja",
      answer: g.meaning,
      distractors: pickDistractors(g.meaning, [points, others, STARTER_GRAMMAR].map((l) => l.map((c) => c.meaning)), 3, rng),
      explanation,
    }, rng);
    qs.push(toPattern);

    const ex = (g.examples ?? []).find((e) => clean(e.ja) && clean(e.zh) && wordBank(e.ja, extras, rng));
    if (ex) {
      qs.push({
        ...base("order"),
        kind: "reorder",
        ask: "排出正確的句子",
        prompt: clean(ex.zh),
        promptLang: "zh",
        pieces: wordBank(ex.ja, extras, rng),
        answer: ex.ja,
        explanation,
      });
    }
    if (!ex || points.length <= 2) qs.push(toMeaning);
  }
  return shuffle(qs, rng).slice(0, MAX_QUESTIONS);
}

function quizQuestions(note, pool, rng) {
  const items = note.analysis.quiz ?? [];
  const ownAnswers = items
    .filter((q) => q.type === "fill" || q.type === "choice")
    .map((q) => q.answer);
  const otherAnswers = pool.answers.filter((a) => a.noteId !== note.id).map((a) => a.text);
  const ownWords = (note.analysis.vocab ?? []).map((v) => clean(v.word));
  const extras = [
    ...phrasesOf(items.filter((q) => q.type === "reorder" || q.type === "translate").map((q) => q.answer ?? "")),
    ...ownWords,
  ];
  const qs = [];

  items.forEach((q, i) => {
    const answer = clean(q.answer);
    if (!answer || !clean(q.prompt)) return;
    const base = { id: `${note.id}_q${i}`, noteId: note.id, explanation: q.explanation ?? "" };
    const listed = (q.choices ?? []).find((c) => normalizeJa(c) === normalizeJa(answer));

    if ((q.type === "choice" || q.type === "fill") && listed && q.choices.length >= 2) {
      qs.push({
        ...base,
        kind: "choice",
        ask: q.type === "fill" ? "選出填入空格的答案" : "選出正確答案",
        prompt: q.prompt,
        promptLang: "ja",
        choices: shuffle(q.choices.map(clean).filter(Boolean), rng),
        answer: listed,
      });
    } else if (q.type === "choice" || q.type === "fill") {
      // No usable choices (older notes): borrow answers of similar length.
      const size = normalizeJa(answer).length;
      const near = (t) => normalizeJa(t).length <= Math.max(size * 2, size + 6);
      const distractors = pickDistractors(
        answer,
        [ownAnswers.filter(near), otherAnswers.filter(near), ownWords.filter(near)],
        3,
        rng,
      );
      if (distractors.length < 2) return;
      qs.push(choice(base, {
        ask: "選出填入空格的答案",
        prompt: q.prompt,
        promptLang: "ja",
        answer,
        distractors,
        explanation: base.explanation,
      }, rng));
    } else if (q.type === "reorder" || q.type === "translate") {
      const given = (q.choices ?? []).map(clean).filter(Boolean);
      const pieces =
        q.type === "reorder" && piecesFit(given, answer) ? shufflePieces(given, rng) : wordBank(answer, extras, rng);
      if (!pieces) return;
      qs.push({
        ...base,
        kind: "reorder",
        ask: q.type === "translate" ? "翻譯成日文" : "把詞語排成正確的句子",
        prompt: q.prompt,
        promptLang: q.type === "translate" ? "zh" : "ja",
        pieces,
        answer,
      });
    }
  });
  return qs.slice(0, MAX_QUESTIONS);
}

const BUILDERS = { vocab: vocabQuestions, grammar: grammarQuestions, quiz: quizQuestions };

/** The questions for one level of a note's unit. */
export function lessonQuestions(level, note, pool, rng = Math.random) {
  if (note?.status !== "done" || !note.analysis || !BUILDERS[level]) return [];
  return BUILDERS[level](note, pool, rng);
}

/** The levels a note's unit has (a level with no questions is left out). */
export function unitLevels(note, pool) {
  return LEVELS.filter((l) => lessonQuestions(l.key, note, pool, seededRandom(1)).length > 0);
}
