import { createContext, useContext, useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase.js";

const UserDocContext = createContext(undefined);

/** Keeps the signed-in user's document (XP, streak, progress) live. */
export function UserDocProvider({ uid, children }) {
  const [data, setData] = useState(undefined);
  useEffect(
    () => onSnapshot(doc(db, "users", uid), (s) => setData(s.data() ?? {}), () => setData({})),
    [uid],
  );
  return <UserDocContext.Provider value={data}>{children}</UserDocContext.Provider>;
}

/** The user document, or undefined while it loads. */
export const useUserDoc = () => useContext(UserDocContext);
