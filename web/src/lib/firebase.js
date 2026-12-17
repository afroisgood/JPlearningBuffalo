import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { firebaseConfig } from "../firebase-config.js";

export const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";

export const app = initializeApp(
  useEmulators
    ? { apiKey: "demo", projectId: "demo-jplearning", storageBucket: "demo-jplearning.appspot.com" }
    : firebaseConfig,
);
export const auth = getAuth(app);
// Keep a copy of the data in the browser (IndexedDB), so pages open from the
// cache at once and the server only sends what changed. Several tabs share it.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export const configured = useEmulators || firebaseConfig.projectId !== "REPLACE_ME";
