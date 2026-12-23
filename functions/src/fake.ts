import type { Analyzer } from "./claude.js";

/** Canned result for local emulator runs (FAKE_CLAUDE=1); never used in production. */
export const fakeAnalyzer: Analyzer = async ({ images, text }) => {
  await new Promise((r) => setTimeout(r, 1500));
  return {
    model: "fake",
    inputTokens: 0,
    outputTokens: 0,
    analysis: {
      title: "〜てしまう 的用法（測試資料）",
      jlptLevels: ["N4"],
      warnings: images.length > 1 ? [] : ["這是模擬器的測試結果，不是真正的分析。"],
      transcript: images.length === 0 ? "" : `--- 第1張 ---\nてしまう\n宿題を忘れてしまった\n(共 ${images.length} 張)`,
      sections: [
        {
          heading: "〜てしまう",
          body: "- 表示動作完成\n- 表示遺憾、後悔\n- 例：｜宿題《しゅくだい》を｜忘《わす》れてしまった。",
        },
      ],
      grammar: [
        {
          pattern: "〜てしまう",
          meaning: "（不小心）…了；…完",
          connection: "動詞て形 + しまう",
          explanation: "表示動作徹底完成，或帶有遺憾、後悔的語氣。口語常說成「〜ちゃう」。",
          jlpt: "N4",
          examples: [
            { ja: "｜宿題《しゅくだい》を｜忘《わす》れてしまった。", zh: "我把作業忘了。" },
            { ja: "ケーキを｜全部《ぜんぶ》｜食《た》べてしまった。", zh: "把蛋糕全部吃完了。" },
          ],
        },
      ],
      vocab: [
        // Photos sent with typed text yield one more word, listed first, so
        // the emulator shows a re-analysis adding a card.
        ...(images.length && text
          ? [{ word: "口語", reading: "こうご", meaning: "口語；口說", partOfSpeech: "名詞", jlpt: "N3" }]
          : []),
        { word: "宿題", reading: "しゅくだい", meaning: "作業", partOfSpeech: "名詞", jlpt: "N5" },
        { word: "忘れる", reading: "わすれる", meaning: "忘記", partOfSpeech: "動詞(二類)", jlpt: "N5" },
        { word: "財布", reading: "さいふ", meaning: "錢包", partOfSpeech: "名詞", jlpt: "N5" },
        { word: "全部", reading: "ぜんぶ", meaning: "全部；所有", partOfSpeech: "名詞・副詞", jlpt: "N5" },
        { word: "なくす", reading: "なくす", meaning: "弄丟", partOfSpeech: "動詞(一類)", jlpt: "N4" },
      ],
      corrections: [
        { original: "忘れてしまた", corrected: "忘れてしまった", explanation: "過去式要有促音「っ」。" },
      ],
      quiz: [
        {
          type: "choice",
          prompt: "｜財布《さいふ》を＿＿＿。",
          choices: ["なくしてしまった", "なくしてしまう", "なくしてしまって", "なくしまった"],
          answer: "なくしてしまった",
          explanation: "已經發生的遺憾用過去式「〜てしまった」。",
        },
        {
          type: "fill",
          prompt: "ケーキを｜全部《ぜんぶ》｜食《た》べて＿＿。",
          choices: ["しまった", "おいた", "みた", "いった"],
          answer: "しまった",
          explanation: "全部吃完了 → 〜てしまった。",
        },
        {
          type: "reorder",
          prompt: "排出「我把作業忘了。」",
          choices: ["｜忘《わす》れて", "｜宿題《しゅくだい》を", "しまった"],
          answer: "｜宿題《しゅくだい》を｜忘《わす》れてしまった。",
          explanation: "受詞＋を＋動詞て形＋しまった。",
        },
        {
          type: "translate",
          prompt: "我把錢包弄丟了。",
          choices: [],
          answer: "｜財布《さいふ》をなくしてしまった。",
          explanation: "なくす（弄丟）＋てしまった。",
        },
      ],
    },
  };
};
