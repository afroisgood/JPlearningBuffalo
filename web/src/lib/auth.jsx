import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "./firebase.js";

const AuthContext = createContext(null);

// state: "loading" | "signedOut" | "denied" | "ready"
export function AuthProvider({ children }) {
  const [state, setState] = useState("loading");
  const [user, setUser] = useState(null);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setUser(u);
        if (!u) return setState("signedOut");
        setState("loading");
        try {
          const entry = await getDoc(doc(db, "allowlist", u.email.toLowerCase()));
          setState(entry.exists() ? "ready" : "denied");
        } catch {
          // Rules refuse the read when the account is not verified/allowed.
          setState("denied");
        }
      }),
    [],
  );

  const value = {
    state,
    user,
    signIn: () => signInWithPopup(auth, googleProvider),
    signOut: () => signOut(auth),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
