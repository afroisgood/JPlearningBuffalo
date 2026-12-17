import test from "node:test";
import assert from "node:assert/strict";
import { buddyLevel, mapHeight, nextLevel, passedLevelToday, railPoints, ROW, stationPoints, TOP, unitState } from "./route.js";

const LV = [{ key: "vocab" }, { key: "grammar" }, { key: "quiz" }];
const note = (id, status = "done") => ({ id, status });

test("stations zigzag down the map", () => {
  const pts = stationPoints(3);
  assert.deepEqual(pts.map((p) => p.y), [TOP, TOP + ROW, TOP + 2 * ROW]);
  assert.notEqual(pts[0].x, pts[1].x);
  assert.ok(mapHeight(3) > pts[2].y);
});

test("rails step down, across, then down", () => {
  const rail = railPoints([{ x: 20, y: 10 }, { x: 70, y: 110 }]);
  assert.deepEqual(rail, [[20, 10], [20, 60], [70, 60], [70, 110]]);
  assert.deepEqual(railPoints([]), []);
});

test("unit state follows analysis and progress", () => {
  const u = { lessons: { a: { vocab: { done: true, perfect: true }, grammar: { done: true, perfect: true }, quiz: { done: true, perfect: false } } } };
  assert.equal(unitState(note("a"), LV, u, null), "done");
  u.lessons.a.quiz.perfect = true;
  assert.equal(unitState(note("a"), LV, u, null), "perfect");
  assert.equal(unitState(note("b"), LV, u, { noteId: "b", level: "vocab" }), "current");
  assert.equal(unitState(note("c"), LV, u, { noteId: "b", level: "vocab" }), "open");
  assert.equal(unitState(note("d", "analyzing"), LV, u, null), "pending");
  assert.equal(unitState(note("e", "error"), LV, u, null), "error");
  assert.equal(unitState(note("f"), [], u, null), "empty");
});

test("next level and buddy level", () => {
  const u = { xp: 250, lessons: { a: { vocab: { done: true } } } };
  assert.equal(nextLevel(note("a"), LV, u).key, "grammar");
  assert.equal(buddyLevel(u), 3);
  assert.equal(buddyLevel(null), 1);
});

test("passedLevelToday looks for a level passed today", () => {
  const at = (iso) => ({ toDate: () => new Date(iso) });
  const today = "2026-12-17";
  assert.equal(passedLevelToday({}, today), false);
  assert.equal(passedLevelToday({ lessons: { n1: { vocab: { done: true, at: at("2026-12-16T03:00:00Z") } } } }, today), false);
  assert.equal(passedLevelToday({ lessons: { n1: { vocab: { done: true, at: at("2026-12-17T03:00:00Z") } } } }, today), true);
  // Just passed: the server time is not back yet.
  assert.equal(passedLevelToday({ lessons: { n1: { vocab: { done: true, at: null } } } }, today), true);
});
