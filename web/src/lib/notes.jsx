import { createContext, useContext, useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "./firebase.js";
import { ensureCards } from "./cards.js";

const NotesContext = createContext(undefined);

/**
 * One live list of the user's notes, oldest first, shared by every page, so
 * moving between pages does not read all the notes again. Also turns finished
 * notes into flashcards (including notes from before cards existed).
 */
export function NotesProvider({ uid, children }) {
  const [value, setValue] = useState({ notes: null, error: "" });

  useEffect(() => {
    setValue({ notes: null, error: "" });
    const q = query(collection(db, "users", uid, "notes"), orderBy("createdAt", "asc"));
    return onSnapshot(
      q,
      (snap) => setValue({ notes: snap.docs.map((d) => ({ id: d.id, ...d.data() })), error: "" }),
      () => setValue((v) => ({ ...v, error: "無法載入筆記，請重新整理頁面。" })),
    );
  }, [uid]);

  useEffect(() => {
    (value.notes ?? []).forEach((n) => ensureCards(uid, n).catch(() => {}));
  }, [value.notes, uid]);

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

/** { notes, error }: notes is null while loading, oldest first. */
export const useNotes = () => useContext(NotesContext);
