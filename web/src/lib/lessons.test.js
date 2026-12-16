import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildPool, chunkSentence, isChoiceCorrect, isReorderCorrect, lessonQuestions, seededRandom, unitLevels,
} from "./lessons.js";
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
  const choices = qs.filter((q) => q.kind === "choice");
  assert.equal(choices.length, 5, "blank word skipped");
  for (const q of choices) {
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices.map(normalizeJa)).size, 4, "choices are distinct");
    assert.ok(q.choices.includes(q.answer));
  }
  const match = qs.find((q) => q.kind === "match");
  assert.ok(match && match.pairs.length === 5);
  assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, "ids are unique");
});

test("grammar level: pattern choice, sentence order, and meaning", () => {
  const qs = lessonQuestions("grammar", note, pool, seededRandom(3));
  const kinds = qs.map((q) => q.id.split("_").pop()).sort();
  assert.deepEqual(kinds, ["meaning", "order", "pattern"]);
  const order = qs.find((q) => q.kind === "reorder");
  assert.ok(isReorderCorrect(chunkSentence(order.answer), order.answer));
  assert.notEqual(order.pieces.join(""), chunkSentence(order.answer).join(""), "pieces are shuffled");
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
  assert.deepEqual(unitLevels({ id: "n3", status: "queued" }, pool), []);
});
