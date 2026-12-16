import { test } from "node:test";
import assert from "node:assert/strict";
import { stampContext, stampInk, stampTilt, stationStamps } from "./stamps.js";

const done = (title, vocab) => ({
  status: "done",
  title,
  analysis: {
    vocab,
    grammar: [],
    quiz: [],
  },
});
const words = [
  { word: "猫", reading: "ねこ", meaning: "貓" },
  { word: "犬", reading: "いぬ", meaning: "狗" },
  { word: "鳥", reading: "とり", meaning: "鳥" },
];

test("stamps follow the route and need every level passed", () => {
  const notes = [
    { id: "a", ...done("動物", words) },
    { id: "b", status: "analyzing", title: "還在分析" },
    { id: "c", ...done("", words) },
  ];
  const at = (iso) => ({ toMillis: () => Date.parse(iso) });
  const userDoc = {
    lessons: {
      a: { vocab: { done: true, perfect: true, at: at("2026-12-15T16:30:00Z") } },
      c: { vocab: { done: false } },
    },
  };
  const stamps = stationStamps(notes, userDoc);
  assert.deepEqual(stamps.map((s) => s.noteId), ["a", "c"], "notes that can't be studied have no station");
  assert.deepEqual(stamps[0], { noteId: "a", no: 1, title: "動物", done: true, perfect: true, on: "2026-12-16" });
  assert.equal(stamps[1].no, 3, "station numbers match the route's unit numbers");
  assert.equal(stamps[1].title, "無題");
  assert.equal(stamps[1].done, false);
  assert.deepEqual(stampContext(stamps), { stationsTotal: 2, stationsDone: 1 });
});

test("stamp ink and tilt are steady per station", () => {
  assert.equal(stampInk(1), stampInk(6));
  assert.notEqual(stampInk(1), stampInk(2));
  for (let n = 1; n < 30; n++) assert.ok(Math.abs(stampTilt(n)) <= 10);
});
