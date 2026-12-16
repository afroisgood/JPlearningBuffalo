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
import { goalOf, todayXp, xpUpdate } from "./xp.js";

const userRef = (uid) => doc(db, "users", uid);
const mistakesCol = (uid) => collection(db, "users", uid, "mistakes");

/** A mistake-book entry is removed after this many right answers in a row. */
export const MISTAKE_CLEAR_STREAK = 2;

/**
 * Adds XP (and keeps the streak) in one transaction, plus any `extra` fields.
 * Returns today's XP before and after, the goal and the streak.
 */
export async function earnXp(uid, amount, extra = {}) {
  const today = dayKey();
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const data = snap.data() ?? {};
    const update = xpUpdate(data, amount, today);
    tx.set(userRef(uid), { ...update, ...extra }, { merge: true });
    return { before: todayXp(data, today), after: update.xpToday, goal: goalOf(data), streak: update.streak };
  });
}

/** Records a finished level and its XP. */
export function finishLesson(uid, noteId, level, { perfect, xp }) {
  const result = { done: true, count: increment(1), at: serverTimestamp() };
  if (perfect) result.perfect = true;
  return earnXp(uid, xp, { lessons: { [noteId]: { [level]: result } } });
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
