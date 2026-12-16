// Firestore side of the game: XP, lesson progress, daily goal and the mistake book.

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase.js";
import { dayKey } from "./srs.js";
import { applyEarn, buyUpdate, cleanNickname, freezeUpdate, gachaUpdate, leaderEntry, lessonBones } from "./economy.js";

const userRef = (uid) => doc(db, "users", uid);
const mistakesCol = (uid) => collection(db, "users", uid, "mistakes");

/** A mistake-book entry is removed after this many right answers in a row. */
export const MISTAKE_CLEAR_STREAK = 2;

const leaderRef = (uid) => doc(db, "leaderboard", uid);

/** Writes the user update, and the public leaderboard entry once they have a nickname. */
function writeUser(tx, uid, data, update) {
  tx.set(userRef(uid), update, { merge: true });
  const next = { ...data, ...update };
  if (next.nickname) tx.set(leaderRef(uid), { ...leaderEntry(next), updatedAt: serverTimestamp() });
}

/**
 * Adds XP and bones in one transaction (see applyEarn for the options).
 * `extra(data)` may add { stats, bones, fields } worked out from the current
 * user document. Returns what was gained, new badges, today's XP before/after
 * and the streak.
 */
export async function earn(uid, options, extra = () => ({})) {
  const today = dayKey();
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    const more = extra(data);
    const opts = { ...options, bones: (options.bones ?? 0) + (more.bones ?? 0), stats: { ...options.stats, ...more.stats } };
    const result = applyEarn(data, opts, today);
    writeUser(tx, uid, data, { ...result.update, ...more.fields });
    return result;
  });
}

export const earnXp = (uid, xp, options = {}) => earn(uid, { ...options, xp });

/**
 * Records a finished level, with XP, bones and unit progress. The result also
 * says whether this level completed the whole unit (its station stamp).
 */
export async function finishLesson(uid, noteId, level, { perfect, xp, unitLevels }) {
  let unitDone = false;
  const result = await earn(uid, { xp }, (data) => {
    const unit = data.lessons?.[noteId] ?? {};
    const prev = unit[level];
    const result = { done: true, count: (prev?.count ?? 0) + 1, at: serverTimestamp() };
    if (perfect || prev?.perfect) result.perfect = true;
    const allDone = (u) => unitLevels.length > 0 && unitLevels.every((l) => u[l]?.done);
    const finishedUnit = !allDone(unit) && allDone({ ...unit, [level]: result });
    unitDone = finishedUnit;
    return {
      stats: { lessons: 1, perfect: perfect ? 1 : 0, units: finishedUnit ? 1 : 0 },
      fields: { lessons: { ...(data.lessons ?? {}), [noteId]: { ...unit, [level]: result } } },
      bones: lessonBones(prev, perfect),
    };
  });
  return { ...result, finishedUnit: unitDone };
}

/** Awards badges that depend on facts outside the user document. */
export function checkBadges(uid, ctx) {
  return earn(uid, { studied: false, ctx });
}

/** Uses streak freezes on missed days. Returns the days covered (0 if none). */
export async function applyStreakFreeze(uid) {
  const today = dayKey();
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    const update = freezeUpdate(data, today);
    if (!update) return 0;
    writeUser(tx, uid, data, update);
    return update.freezeUsed.days;
  });
}

/** Buys a shop item. Throws with a message the user can read. */
export async function buy(uid, itemId) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    const { update, error } = buyUpdate(data, itemId);
    if (error) throw new Error(error);
    writeUser(tx, uid, data, update);
  });
}

/** Turns the gacha once. Returns { item, repeat }; throws with a readable message. */
export async function pullGacha(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    const { update, item, repeat, error } = gachaUpdate(data);
    if (error) throw new Error(error);
    writeUser(tx, uid, data, update);
    return { item, repeat };
  });
}

/** Uses one heart refill. Returns false if there is none left. */
export async function spendHeartRefill(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    const have = data.inventory?.heartRefill ?? 0;
    if (have < 1) return false;
    tx.set(userRef(uid), { inventory: { ...data.inventory, heartRefill: have - 1 } }, { merge: true });
    return true;
  });
}

/** Wears an outfit the user owns (or takes off the slot with null). */
export async function wear(uid, slot, itemId) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    if (itemId && !data.owned?.[itemId]) throw new Error("還沒有這件服裝。");
    writeUser(tx, uid, data, { outfit: { ...(data.outfit ?? {}), [slot]: itemId } });
  });
}

/** Sets the nickname and avatar colour shown on the leaderboard. */
export async function saveProfile(uid, { nickname, avatarColor }) {
  const name = cleanNickname(nickname);
  if (!name) throw new Error("暱稱要 1 到 12 個字。");
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    writeUser(tx, uid, data, { nickname: name, avatarColor });
  });
}

/** Everyone on the leaderboard. */
export async function loadLeaderboard() {
  const snap = await getDocs(collection(db, "leaderboard"));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export function setDailyGoal(uid, goal) {
  return setDoc(userRef(uid), { dailyGoal: goal }, { merge: true });
}

/** Whether a level of a note's unit has been finished. */
export const levelDone = (userDoc, noteId, level) => !!userDoc?.lessons?.[noteId]?.[level]?.done;
export const levelPerfect = (userDoc, noteId, level) => !!userDoc?.lessons?.[noteId]?.[level]?.perfect;

// --- Mistake book -----------------------------------------------------------

/** Puts a missed question in the mistake book (or resets its streak). */
export function recordMistake(uid, question, noteTitle = "") {
  const plain = JSON.parse(JSON.stringify(question)); // drop undefined fields
  return setDoc(
    doc(mistakesCol(uid), question.id),
    {
      question: plain,
      noteId: question.noteId ?? "",
      noteTitle,
      correctStreak: 0,
      wrongCount: increment(1),
      lastWrongAt: serverTimestamp(),
    },
    { merge: true },
  );
}

/** Saves a mistake-book answer. Returns true when the entry was cleared. */
export async function answerMistake(uid, entry, correct) {
  const ref = doc(mistakesCol(uid), entry.id);
  if (!correct) {
    await updateDoc(ref, { correctStreak: 0, wrongCount: increment(1), lastWrongAt: serverTimestamp() });
    return false;
  }
  const streak = (entry.correctStreak ?? 0) + 1;
  if (streak >= MISTAKE_CLEAR_STREAK) {
    await deleteDoc(ref);
    return true;
  }
  await updateDoc(ref, { correctStreak: streak });
  return false;
}

/** All mistake-book entries, most recently missed first. */
export async function loadMistakes(uid) {
  const snap = await getDocs(query(mistakesCol(uid), orderBy("lastWrongAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
