import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyEarn, BADGES, buyUpdate, cleanNickname, freezeUpdate, GACHA_ODDS, GACHA_OUTFITS, GACHA_PRICE, GACHA_REFUND,
  gachaDraw, gachaUpdate, lessonBones, newBadges, OUTFITS,
} from "./economy.js";

const D = "2026-12-16";

test("first lesson: XP, bones and the first badge", () => {
  const r = applyEarn({}, { xp: 15, bones: 5, stats: { lessons: 1, perfect: 1 } }, D, 0);
  assert.equal(r.gainedXp, 15);
  assert.deepEqual(r.newBadges.map((b) => b.id), ["firstLesson", "perfect"]);
  assert.equal(r.gainedBones, 5 + 10 + 10);
  assert.equal(r.update.bones, 25);
  assert.equal(r.update.badges.firstLesson, D);
  assert.equal(r.reachedGoal, false);
});

test("reaching the daily goal gives bones once and counts a goal day", () => {
  const user = { xp: 15, xpDay: D, xpToday: 15, streak: 1, lastStudyDate: D, bones: 0, badges: { firstLesson: D, perfect: D }, stats: { lessons: 1, perfect: 1 } };
  const r = applyEarn(user, { xp: 10 }, D, 0);
  assert.equal(r.reachedGoal, true);
  assert.equal(r.update.stats.goalDays, 1);
  assert.deepEqual(r.newBadges.map((b) => b.id), ["goal1"]);
  assert.equal(r.gainedBones, 5 + 10);
  const again = applyEarn({ ...user, ...r.update }, { xp: 10 }, D, 0);
  assert.equal(again.reachedGoal, false);
  assert.equal(again.gainedBones, 0);
});

test("double XP doubles XP while it lasts", () => {
  const user = { doubleXpUntil: 1000 };
  assert.equal(applyEarn(user, { xp: 10 }, D, 999).gainedXp, 20);
  assert.equal(applyEarn(user, { xp: 10 }, D, 1000).gainedXp, 10);
});

test("a badge-only check does not count as studying", () => {
  const r = applyEarn({ streak: 2, lastStudyDate: "2026-12-10" }, { studied: false, ctx: { notesDone: 5 } }, D, 0);
  assert.deepEqual(r.newBadges.map((b) => b.id), ["notes5"]);
  assert.equal(r.update.lastStudyDate, undefined);
  assert.equal(r.update.bones, 20);
  assert.deepEqual(newBadges({ badges: { notes5: D } }, { notesDone: 9 }), []);
});

test("lesson bones: first clear, first perfect, replay", () => {
  assert.equal(lessonBones(undefined, false), 3);
  assert.equal(lessonBones(undefined, true), 5);
  assert.equal(lessonBones({ done: true }, true), 3);
  assert.equal(lessonBones({ done: true, perfect: true }, true), 1);
});

test("streak freeze covers missed days when there are enough", () => {
  const user = { lastStudyDate: "2026-12-14", streak: 5, inventory: { streakFreeze: 2, heartRefill: 1 } };
  assert.deepEqual(freezeUpdate(user, D), {
    lastStudyDate: "2026-12-15",
    inventory: { streakFreeze: 1, heartRefill: 1 },
    freezeUsed: { on: D, days: 1 },
  });
  assert.equal(freezeUpdate({ ...user, lastStudyDate: "2026-12-12" }, D), null, "3 missed days, only 2 freezes");
  assert.equal(freezeUpdate({ ...user, lastStudyDate: "2026-12-15" }, D), null, "nothing missed");
  assert.equal(freezeUpdate({ ...user, streak: 0 }, D), null);
});

test("buying items and outfits", () => {
  assert.match(buyUpdate({ bones: 10 }, "streakFreeze").error, /還差 10 根/);
  assert.deepEqual(buyUpdate({ bones: 50, inventory: { streakFreeze: 1 } }, "streakFreeze").update, {
    bones: 30, inventory: { streakFreeze: 2 },
  });
  assert.match(buyUpdate({ bones: 50, inventory: { streakFreeze: 2 } }, "streakFreeze").error, /最多/);
  assert.deepEqual(buyUpdate({ bones: 30, outfit: { acc: "glasses" } }, "schoolCap").update, {
    bones: 0, owned: { schoolCap: true }, outfit: { acc: "glasses", hat: "schoolCap" },
  });
  assert.match(buyUpdate({ bones: 99, owned: { schoolCap: true } }, "schoolCap").error, /已經有/);
  const d = buyUpdate({ bones: 25, doubleXpUntil: 5000 }, "doubleXp", 1000).update;
  assert.equal(d.doubleXpUntil, 5000 + 15 * 60 * 1000, "stacks on a running card");
});

test("nicknames", () => {
  assert.equal(cleanNickname("  小明  "), "小明");
  assert.equal(cleanNickname("   "), null);
  assert.equal(cleanNickname("一二三四五六七八九十一二"), "一二三四五六七八九十一二");
  assert.equal(cleanNickname("一二三四五六七八九十一二三"), null);
});

test("gacha odds pick a rarity, then an item of that rarity", () => {
  const seq = (...xs) => () => xs.shift();
  assert.equal(gachaDraw(seq(0.05, 0)).id, "stationCap"); // under 10%: three stars
  assert.equal(gachaDraw(seq(0.2, 0)).rarity, 2);
  assert.equal(gachaDraw(seq(0.2, 0.99)).rarity, 2);
  assert.equal(gachaDraw(seq(0.5, 0)).rarity, 1);
  assert.equal(gachaDraw(seq(0.99, 0.99)).rarity, 1);
  assert.equal(Object.values(GACHA_ODDS).reduce((a, b) => a + b, 0).toFixed(6), "1.000000");
  // Every gacha item has art and is not sold in the shop.
  for (const o of GACHA_OUTFITS) assert.ok(!OUTFITS.some((s) => s.id === o.id), o.id);
});

test("a gacha pull costs bones, adds and wears new items, refunds repeats", () => {
  const rng = () => 0.05; // always the station master's cap
  assert.match(gachaUpdate({ bones: GACHA_PRICE - 1 }, rng).error, /骨頭不夠/);

  const first = gachaUpdate({ bones: 50, outfit: { acc: "bowtie" } }, rng);
  assert.equal(first.item.id, "stationCap");
  assert.equal(first.repeat, false);
  assert.equal(first.update.bones, 50 - GACHA_PRICE);
  assert.deepEqual(first.update.owned, { stationCap: true });
  assert.deepEqual(first.update.outfit, { acc: "bowtie", hat: "stationCap" });
  assert.equal(first.update.stats.gacha, 1);

  const again = gachaUpdate({ bones: 50, owned: { stationCap: true }, outfit: { hat: null } }, rng);
  assert.equal(again.repeat, true);
  assert.equal(again.update.bones, 50 - GACHA_PRICE + GACHA_REFUND);
  assert.equal(again.update.owned, undefined);
  assert.equal(again.update.outfit, undefined);
});

test("the all-stations badge needs at least three stations, all stamped", () => {
  const badge = BADGES.find((b) => b.id === "allStations");
  assert.equal(badge.test({}, { stationsTotal: 2, stationsDone: 2 }), false);
  assert.equal(badge.test({}, { stationsTotal: 3, stationsDone: 2 }), false);
  assert.equal(badge.test({}, { stationsTotal: 3, stationsDone: 3 }), true);
  assert.equal(badge.test({}, {}), false);
});
