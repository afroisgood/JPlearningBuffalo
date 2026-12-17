import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase.js";
import { addDays, dayKey, dayStart, schedule } from "./srs.js";

export const NEW_CARDS_PER_DAY = 20;

const cardsCol = (uid) => collection(db, "users", uid, "cards");

/** The flashcards a finished note yields: one per vocabulary word and grammar point. */
export function cardsFromNote(note) {
  const a = note.analysis;
  if (!a) return [];
  const base = { noteId: note.id, noteTitle: note.title || a.title || "" };
  const vocab = a.vocab
    .filter((v) => v.word?.trim())
    .map((v, i) => ({
      id: `${note.id}_v${i}`,
      ...base,
      type: "vocab",
      front: v.word,
      reading: v.reading,
      meaning: v.meaning,
      partOfSpeech: v.partOfSpeech,
      jlpt: v.jlpt,
      order: i,
    }));
  const grammar = a.grammar
    .filter((g) => g.pattern?.trim())
    .map((g, i) => ({
      id: `${note.id}_g${i}`,
      ...base,
      type: "grammar",
      front: g.pattern,
      meaning: g.meaning,
      connection: g.connection,
      example: g.examples?.[0]?.ja ?? "",
      exampleZh: g.examples?.[0]?.zh ?? "",
      jlpt: g.jlpt,
      order: 100 + i,
    }));
  return [...vocab, ...grammar];
}

const pending = new Set();

/**
 * Adds a finished note's flashcards once, then records the count on the note
 * so it is not done again. Safe to call on every render.
 */
export async function ensureCards(uid, note) {
  if (note.status !== "done" || note.cardCount != null || pending.has(note.id)) return;
  pending.add(note.id);
  try {
    const cards = cardsFromNote(note);
    const batch = writeBatch(db);
    for (const { id, ...card } of cards) {
      batch.set(doc(cardsCol(uid), id), {
        ...card,
        state: "new",
        suspended: false,
        reps: 0,
        interval: 0,
        ease: 2.5,
        lapses: 0,
        due: null,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, "users", uid, "notes", note.id), { cardCount: cards.length });
    await batch.commit();
  } finally {
    pending.delete(note.id);
  }
}

/** Deletes a note together with its flashcards and mistake-book entries. */
export async function deleteNoteWithCards(uid, noteId) {
  const [cards, mistakes] = await Promise.all([
    getDocs(query(cardsCol(uid), where("noteId", "==", noteId))),
    getDocs(query(collection(db, "users", uid, "mistakes"), where("noteId", "==", noteId))),
  ]);
  const batch = writeBatch(db);
  [...cards.docs, ...mistakes.docs].forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "users", uid, "notes", noteId));
  await batch.commit();
}

/** Longest note title, in characters. */
export const MAX_TITLE = 80;

/**
 * Renames a note, and the note title its flashcards and mistake-book entries
 * show. Throws with a message the user can read.
 */
export async function renameNote(uid, noteId, title) {
  const name = (title ?? "").trim().replace(/\s+/g, " ");
  if (!name) throw new Error("名稱不能空白。");
  if ([...name].length > MAX_TITLE) throw new Error(`名稱最多 ${MAX_TITLE} 個字。`);
  const [cards, mistakes] = await Promise.all([
    getDocs(query(cardsCol(uid), where("noteId", "==", noteId))),
    getDocs(query(collection(db, "users", uid, "mistakes"), where("noteId", "==", noteId))),
  ]);
  const batch = writeBatch(db);
  batch.update(doc(db, "users", uid, "notes", noteId), { title: name, updatedAt: serverTimestamp() });
  [...cards.docs, ...mistakes.docs].forEach((d) => batch.update(d.ref, { noteTitle: name }));
  await batch.commit();
  return name;
}

/** Today's review: due cards first, then new cards up to the daily limit. */
export async function loadToday(uid) {
  const today = dayKey();
  const tomorrow = dayStart(addDays(today, 1));
  const [dueSnap, newSnap, introducedSnap] = await Promise.all([
    getDocs(query(cardsCol(uid), where("due", "<", tomorrow))),
    getDocs(query(cardsCol(uid), where("state", "==", "new"))),
    getDocs(query(cardsCol(uid), where("introducedOn", "==", today))),
  ]);
  const toCard = (d) => ({ id: d.id, ...d.data() });

  const due = dueSnap.docs
    .map(toCard)
    .filter((c) => !c.suspended && c.state !== "new")
    .sort((a, b) => a.due.toMillis() - b.due.toMillis());

  const newLeft = Math.max(0, NEW_CARDS_PER_DAY - introducedSnap.size);
  const fresh = newSnap.docs
    .map(toCard)
    .filter((c) => !c.suspended)
    .sort(
      (a, b) =>
        (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0) ||
        a.noteId.localeCompare(b.noteId) ||
        a.order - b.order,
    );

  return { due, newCards: fresh.slice(0, newLeft), newTotal: fresh.length, newLeft };
}

/** Saves an answer and returns the updated card. */
export async function answerCard(uid, card, rating) {
  const today = dayKey();
  const next = schedule(card, rating, today);
  const update = { ...next, lastReviewedAt: serverTimestamp() };
  if (card.state === "new") update.introducedOn = today;
  await updateDoc(doc(cardsCol(uid), card.id), update);
  return { ...card, ...next, introducedOn: update.introducedOn ?? card.introducedOn };
}
