import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayKey, dayStart, daysBetween, intervalLabel, nextStreak, schedule } from "./srs.js";

const today = "2026-12-16";

test("day keys follow Taiwan time", () => {
  assert.equal(dayKey(new Date("2026-12-16T16:30:00Z")), "2026-12-17");
  assert.equal(dayStart("2026-12-17").toISOString(), "2026-12-16T16:00:00.000Z");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-16", "2026-12-20"), 4);
});

test("a new card", () => {
  assert.equal(schedule({}, "good", today).interval, 1);
  assert.equal(schedule({}, "easy", today).interval, 4);
  const again = schedule({}, "again", today);
  assert.equal(again.interval, 0);
  assert.equal(again.state, "learning");
  assert.equal(again.lapses, 0, "forgetting a new card is not a lapse");
  assert.equal(again.due.getTime(), dayStart(today).getTime(), "stays due today");
  assert.equal(schedule({}, "good", today).due.getTime(), dayStart("2026-12-17").getTime());
});

test("intervals grow with each good answer", () => {
  let card = {};
  const seen = [];
  for (let i = 0; i < 5; i++) {
    card = { ...card, ...schedule(card, "good", today) };
    seen.push(card.interval);
  }
  assert.deepEqual(seen, [1, 3, 8, 20, 50]);
});

test("hard grows slower than good, easy faster, and ease moves", () => {
  const card = { reps: 3, interval: 10, ease: 2.5 };
  const hard = schedule(card, "hard", today);
  const good = schedule(card, "good", today);
  const easy = schedule(card, "easy", today);
  assert.ok(hard.interval < good.interval && good.interval < easy.interval);
  assert.equal(hard.ease, 2.35);
  assert.equal(easy.ease, 2.65);
});

test("forgetting a learned card resets it and lowers ease", () => {
  const r = schedule({ reps: 4, interval: 30, ease: 1.4, lapses: 1 }, "again", today);
  assert.equal(r.reps, 0);
  assert.equal(r.lapses, 2);
  assert.equal(r.ease, 1.3, "ease has a floor");
});

test("button labels", () => {
  assert.equal(intervalLabel({}, "again", today), "再一次");
  assert.equal(intervalLabel({}, "good", today), "1 天");
  assert.equal(intervalLabel({ reps: 5, interval: 100, ease: 2.5 }, "good", today), "8 個月");
});

test("streak", () => {
  assert.equal(nextStreak(undefined, 0, today), 1);
  assert.equal(nextStreak("2026-12-15", 4, today), 5);
  assert.equal(nextStreak(today, 5, today), 5);
  assert.equal(nextStreak("2026-12-13", 9, today), 1);
});
