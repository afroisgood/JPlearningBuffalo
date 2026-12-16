import { test } from "node:test";
import assert from "node:assert/strict";
import { currentStreak, todayXp, weekKey, xpUpdate } from "./xp.js";

test("weekKey is the Monday of the week", () => {
  assert.equal(weekKey("2026-12-16"), "2026-12-14"); // Wednesday
  assert.equal(weekKey("2026-12-14"), "2026-12-14"); // Monday
  assert.equal(weekKey("2026-12-20"), "2026-12-14"); // Sunday
  assert.equal(weekKey("2027-01-01"), "2026-12-28"); // across the year
});

test("xpUpdate adds to today, the week and the total", () => {
  const first = xpUpdate({}, 10, "2026-12-16");
  assert.deepEqual(first, {
    xp: 10, xpDay: "2026-12-16", xpToday: 10, xpWeekKey: "2026-12-14", xpWeek: 10,
    lastStudyDate: "2026-12-16", streak: 1,
  });
  const second = xpUpdate(first, 5, "2026-12-16");
  assert.equal(second.xpToday, 15);
  assert.equal(second.xpWeek, 15);
  assert.equal(second.streak, 1);
});

test("a new day resets today's XP and extends the streak", () => {
  const doc = { xp: 40, xpDay: "2026-12-16", xpToday: 25, xpWeekKey: "2026-12-14", xpWeek: 40, lastStudyDate: "2026-12-16", streak: 3 };
  const next = xpUpdate(doc, 1, "2026-12-17");
  assert.equal(next.xpToday, 1);
  assert.equal(next.xpWeek, 41);
  assert.equal(next.streak, 4);
  assert.equal(todayXp(doc, "2026-12-17"), 0);
  assert.equal(todayXp(doc, "2026-12-16"), 25);
});

test("a new week resets the weekly XP; a missed day resets the streak", () => {
  const doc = { xp: 40, xpDay: "2026-12-18", xpToday: 5, xpWeekKey: "2026-12-14", xpWeek: 40, lastStudyDate: "2026-12-18", streak: 5 };
  const next = xpUpdate(doc, 10, "2026-12-21");
  assert.equal(next.xpWeekKey, "2026-12-21");
  assert.equal(next.xpWeek, 10);
  assert.equal(next.streak, 1);
  assert.equal(currentStreak(doc, "2026-12-19"), 5);
  assert.equal(currentStreak(doc, "2026-12-20"), 0);
});
