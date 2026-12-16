import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEarn, buyUpdate, cleanNickname, freezeUpdate, lessonBones, newBadges } from "./economy.js";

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
