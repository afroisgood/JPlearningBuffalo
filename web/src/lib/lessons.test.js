import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blankWord, buildPool, chunkSentence, isChoiceCorrect, isReorderCorrect, lessonQuestions, posKey, seededRandom, trimReorder, unitLevels,
} from "./lessons.js";
import { isTypedCorrect } from "./kana.js";
import { normalizeJa, rubyReading, stripRuby } from "./ruby.js";

const note = {
  id: "n1",
  status: "done",
  analysis: {
    vocab: [
      { word: "宿題", reading: "しゅくだい", meaning: "作業" },
      { word: "忘れる", reading: "わすれる", meaning: "忘記" },
      { word: "財布", reading: "さいふ", meaning: "錢包" },
      { word: "ケーキ", reading: "けーき", meaning: "蛋糕" },
      { word: " ", reading: "", meaning: "" },
      { word: "全部", reading: "ぜんぶ", meaning: "全部" },
    ],
    grammar: [
      {
        pattern: "〜てしまう", meaning: "（不小心）…了", connection: "動詞て形＋しまう",
        examples: [{ ja: "ケーキを｜全部《ぜんぶ》｜食《た》べてしまった。", zh: "把蛋糕全部吃完了。" }],
      },
    ],
    quiz: [
      { type: "choice", prompt: "｜財布《さいふ》を＿＿。", choices: ["なくしてしまった", "なくした", "なくして"], answer: "なくしてしまった", explanation: "" },
      { type: "fill", prompt: "｜宿題《しゅくだい》を＿＿。", choices: [], answer: "｜忘《わす》れてしまった", explanation: "" },
      { type: "reorder", prompt: "排出句子", choices: ["食べて", "ケーキを", "しまった"], answer: "ケーキを食べてしまった。", explanation: "" },
      { type: "translate", prompt: "我把作業忘了。", choices: [], answer: "｜宿題《しゅくだい》を｜忘《わす》れてしまった。", explanation: "" },
    ],
  },
};
const pool = buildPool([note]);

test("ruby helpers", () => {
  assert.equal(stripRuby("｜食《た》べる"), "食べる");
  assert.equal(rubyReading("｜食《た》べる"), "たべる");
  assert.equal(normalizeJa("ケーキを ｜食《た》べた。"), "ケーキを食べた");
});

test("chunkSentence splits into phrases and keeps furigana", () => {
  assert.deepEqual(chunkSentence("ケーキを｜全部《ぜんぶ》｜食《た》べてしまった。"), [
    "ケーキを", "｜全部《ぜんぶ》", "｜食《た》べてしまった",
  ]);
  assert.deepEqual(chunkSentence("｜私《わたし》はケーキが｜好《す》きです"), ["｜私《わたし》は", "ケーキが", "｜好《す》きです"]);
  assert.deepEqual(chunkSentence("毎朝お茶を飲みます"), ["毎朝", "お茶を", "飲みます"]);
  assert.equal(chunkSentence("たべてしまった"), null, "too few pieces");
  const long = chunkSentence("｜昨日《きのう》、｜駅《えき》で｜友達《ともだち》とコーヒーを｜飲《の》んで｜本《ほん》を｜読《よ》んだ");
  assert.ok(long.length <= 6);
  assert.equal(long.join(""), "｜昨日《きのう》｜駅《えき》で｜友達《ともだち》とコーヒーを｜飲《の》んで｜本《ほん》を｜読《よ》んだ");
});

test("answer checks ignore furigana and punctuation", () => {
  assert.ok(isReorderCorrect(["ケーキを", "｜食《た》べて", "しまった"], "ケーキを食べてしまった。"));
  assert.ok(!isReorderCorrect(["食べて", "ケーキを", "しまった"], "ケーキを食べてしまった。"));
  assert.ok(isChoiceCorrect("｜忘《わす》れた", "忘れた"));
});

test("vocab level: one question per word, valid choices, and a match round", () => {
  const qs = lessonQuestions("vocab", note, pool, seededRandom(7));
  const perWord = qs.filter((q) => q.kind !== "match");
  assert.equal(perWord.length, 5, "blank word skipped");
  for (const q of perWord.filter((q) => q.kind === "choice")) {
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices.map(normalizeJa)).size, 4, "choices are distinct");
    assert.ok(q.choices.includes(q.answer));
  }
  for (const q of perWord.filter((q) => q.kind === "type")) {
    assert.ok(q.accept.length > 0 && q.answer && q.hint);
  }
  const match = qs.find((q) => q.kind === "match");
  assert.ok(match && match.pairs.length === 5);
  assert.ok(match.pairs.every((p) => !/[一-鿿]/.test(p.ja)), "match shows kana, not kanji");
  assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, "ids are unique");
});

test("vocab questions don't give the meaning away and use near-miss choices", () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((seed) => lessonQuestions("vocab", note, pool, seededRandom(seed)));
  const byType = (t) => all.filter((q) => q.id.endsWith(`_${t}`));

  const meaning = byType("meaning");
  assert.ok(meaning.length > 0);
  for (const q of meaning) assert.ok(!/[一-鿿]/.test(q.prompt), `kana-only prompt: ${q.prompt}`);

  const reading = byType("reading").find((q) => q.prompt === "宿題");
  assert.ok(reading, "宿題 gets a reading question");
  const near = reading.choices.filter((c) => c !== "しゅくだい");
  assert.ok(near.every((c) => c.length >= 4 && /^し|^じ/.test(c)), `look-alike readings: ${near}`);

  const typed = byType("typeReading")[0];
  assert.equal(typed.kind, "type");
  assert.ok(isTypedCorrect(typed.answer, typed.accept));

  const fill = byType("fill")[0];
  assert.ok(fill, "a word that appears in an example gets a fill-in");
  assert.match(fill.prompt, /＿＿＿/);
  assert.ok(fill.accept.some((a) => fill.prompt.length && isTypedCorrect(a, fill.accept)));
  assert.ok(!fill.hint.includes("意思：全部"), "no hint that spells out the answer");

  const word = byType("word")[0];
  assert.ok(word.choices.every((c) => !/[一-鿿]/.test(c)), "word choices are kana only");
});

test("blankWord finds the word through furigana marks", () => {
  assert.equal(blankWord("ケーキを｜全部《ぜんぶ》｜食《た》べてしまった。", "全部"), "ケーキを＿＿＿｜食《た》べてしまった。");
  assert.equal(blankWord("｜宿題《しゅくだい》を｜忘《わす》れる。", "忘れる"), "｜宿題《しゅくだい》を＿＿＿。");
  assert.equal(blankWord("ケーキを食べた", "ケーキ"), "＿＿＿を食べた");
  assert.equal(blankWord("ケーキを食べた", "財布"), null);
});

test("posKey groups Chinese part-of-speech labels", () => {
  assert.equal(posKey("動詞(一類)"), "verb");
  assert.equal(posKey("な形容詞"), "na");
  assert.equal(posKey("形容動詞"), "na");
  assert.equal(posKey("い形容詞"), "i");
  assert.equal(posKey("名詞・副詞"), "adv");
  assert.equal(posKey("名詞"), "noun");
  assert.equal(posKey(undefined), "");
});

test("grammar level: pattern choice, sentence order, and meaning", () => {
  const qs = lessonQuestions("grammar", note, pool, seededRandom(3));
  const kinds = qs.map((q) => q.id.split("_").pop()).sort();
  assert.deepEqual(kinds, ["meaning", "order", "pattern"]);
  const order = qs.find((q) => q.kind === "reorder");
  assert.ok(isReorderCorrect(chunkSentence(order.answer), order.answer));
  assert.notEqual(order.pieces.join(""), chunkSentence(order.answer).join(""), "pieces are shuffled");
});

test("long sentences get no wrong pieces, short ones only a couple", () => {
  const examples = [
    { ja: "私にとって映画館は魔法の世界のような場所だ。", zh: "對我來說電影院是像魔法世界般的地方。" },
    { ja: "子どもにとって遊びは大切だ。", zh: "對孩子來說玩很重要。" },
    { ja: "彼にとって日本語は難しい言葉です。", zh: "對他來說日語是很難的語言。" },
    { ja: "猫が好き。", zh: "喜歡貓。" },
  ];
  const big = {
    id: "big",
    status: "done",
    analysis: {
      grammar: examples.map((e, i) => ({ pattern: `〜にとって${i}`, meaning: `對…來說${i}`, examples: [e] })),
      vocab: ["主人公", "観客", "叫ぶ", "体験", "集中", "印象"].map((w) => ({ word: w, reading: "", meaning: w })),
      quiz: [],
    },
  };
  for (let seed = 1; seed <= 20; seed++) {
    for (const q of lessonQuestions("grammar", big, buildPool([big]), seededRandom(seed))) {
      if (q.kind !== "reorder") continue;
      const own = chunkSentence(q.answer, 1).length;
      const extra = q.pieces.length - own;
      assert.ok(q.pieces.length <= 8, `${q.pieces.length} pieces for ${q.answer}`);
      assert.equal(extra, own >= 4 ? 0 : own === 3 ? 1 : 2, `${q.answer}: ${q.pieces}`);
    }
  }
});

test("quiz level converts every AI question type", () => {
  const qs = lessonQuestions("quiz", note, pool, seededRandom(5));
  assert.deepEqual(qs.map((q) => q.kind), ["choice", "choice", "reorder", "reorder"]);
  const fill = qs[1];
  assert.ok(fill.choices.length >= 3 && fill.choices.includes(fill.answer), "fill gets borrowed choices");
  assert.deepEqual([...qs[2].pieces].sort(), ["しまった", "ケーキを", "食べて"]);
  assert.equal(qs[3].ask, "翻譯成日文");
});

test("unitLevels leaves out empty levels and unfinished notes", () => {
  assert.deepEqual(unitLevels(note, pool).map((l) => l.key), ["vocab", "grammar", "quiz"]);
  const vocabOnly = { id: "n2", status: "done", analysis: { vocab: [{ word: "猫", reading: "ねこ", meaning: "貓" }], grammar: [], quiz: [] } };
  const levels = unitLevels(vocabOnly, buildPool([note, vocabOnly]));
  assert.deepEqual(levels.map((l) => l.key), ["vocab"]);
  const q = lessonQuestions("vocab", vocabOnly, buildPool([note, vocabOnly]), seededRandom(1))[0];
  assert.equal(q.choices.length, 4, "a one-word note borrows wrong choices");
  assert.equal(q.prompt, "ねこ", "the meaning question shows the reading, not 猫");
  assert.deepEqual(unitLevels({ id: "n3", status: "queued" }, pool), []);
});

test("trimReorder cuts an old flooded word bank down to the sentence and a few wrong pieces", () => {
  const answer = "｜映画館《えいがかん》で｜見《み》るのが｜好《す》きです";
  const right = ["｜映画館《えいがかん》で", "見るのが", "好きです"];
  const wrong = ["映画館は", "一本", "場所です", "私にとって", "無数", "急ぐしかない", "彼に", "見る", "好き"];
  const q = { kind: "reorder", answer, pieces: [...wrong.slice(0, 4), right[2], ...wrong.slice(4), right[0], right[1]] };
  const out = trimReorder(q, () => 0.3);
  // Three right pieces get one wrong piece, like a new question.
  assert.equal(out.pieces.length, 4);
  for (const p of right) assert.ok(out.pieces.includes(p));
  assert.ok(wrong.includes(out.pieces.find((p) => !right.includes(p))));
  assert.equal(out.answer, answer);
});

test("trimReorder leaves a fine question and other kinds alone", () => {
  const fine = { kind: "reorder", answer: "AB C", pieces: ["C", "AB", "X"] };
  assert.equal(trimReorder(fine), fine);
  const choice = { kind: "choice", choices: ["a", "b"] };
  assert.equal(trimReorder(choice), choice);
  // Pieces that cannot spell the answer: unchanged rather than broken.
  const odd = { kind: "reorder", answer: "ZZZ", pieces: ["A", "B", "C", "D", "E", "F"] };
  assert.equal(trimReorder(odd), odd);
});
