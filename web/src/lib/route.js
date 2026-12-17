// Layout and state for the pixel route map on the learning page (pure).

import { dayKey } from "./srs.js";

const levelDone = (userDoc, noteId, level) => !!userDoc?.lessons?.[noteId]?.[level]?.done;
const levelPerfect = (userDoc, noteId, level) => !!userDoc?.lessons?.[noteId]?.[level]?.perfect;

export const ROW = 104; // px between stations
export const TOP = 96; // px above the first station
const XS = [26, 70, 34, 74, 22, 64]; // % across the map, repeating

/** Where each of `n` stations sits: x in % of the width, y in px. */
export function stationPoints(n) {
  return Array.from({ length: n }, (_, i) => ({ x: XS[i % XS.length], y: TOP + i * ROW }));
}

export const mapHeight = (n) => TOP + Math.max(0, n - 1) * ROW + 72;

/** Stepped rail between stations: down, across, down. */
export function railPoints(points) {
  const out = [];
  points.forEach((p, i) => {
    if (i === 0) {
      out.push([p.x, p.y]);
      return;
    }
    const prev = points[i - 1];
    const mid = (prev.y + p.y) / 2;
    out.push([prev.x, mid], [p.x, mid], [p.x, p.y]);
  });
  return out;
}

/**
 * done / perfect: every level passed (perfect = all without losing a heart);
 * current: holds the learner's next level; open: can be played;
 * pending: still being analyzed; error: analysis failed; empty: nothing to ask.
 */
export function unitState(note, levels, userDoc, current) {
  if (note.status === "error") return "error";
  if (note.status !== "done") return "pending";
  if (!levels.length) return "empty";
  if (levels.every((l) => levelDone(userDoc, note.id, l.key))) {
    return levels.every((l) => levelPerfect(userDoc, note.id, l.key)) ? "perfect" : "done";
  }
  return current?.noteId === note.id ? "current" : "open";
}

/** The level a learner can play next in a unit, or null when it is finished. */
export function nextLevel(note, levels, userDoc) {
  return levels.find((l) => !levelDone(userDoc, note.id, l.key)) ?? null;
}

/** 巴福柔's level: one level per 100 XP. */
export const buddyLevel = (userDoc) => 1 + Math.floor((userDoc?.xp ?? 0) / 100);

/** Small decorations (grass tufts) at fixed, scattered spots. */
export function tufts(n, height) {
  const out = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const count = Math.max(3, n * 2);
  for (let i = 0; i < count; i++) out.push({ x: 4 + rand() * 88, y: 12 + rand() * (height - 30) });
  return out;
}

/**
 * Whether any level was passed today. A level just passed may not have its
 * server time yet, so a missing time counts as today.
 */
export function passedLevelToday(userDoc, today = dayKey()) {
  return Object.values(userDoc?.lessons ?? {}).some((unit) =>
    Object.values(unit ?? {}).some((l) => l?.done && (!l.at?.toDate || dayKey(l.at.toDate()) === today)),
  );
}
