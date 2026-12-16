import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";
import { firebaseConfig } from "../firebase-config.js";

const useEmulators = import.meta.env.VITE_USE_EMULATORS === "true";

export const app = initializeApp(
  useEmulators
    ? { apiKey: "demo", projectId: "demo-jplearning", storageBucket: "demo-jplearning.appspot.com" }
    : firebaseConfig,
);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}

export const configured = useEmulators || firebaseConfig.projectId !== "REPLACE_ME";
