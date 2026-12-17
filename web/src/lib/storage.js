// Cloud Storage lives in its own module so its SDK is only loaded by the
// pages that show or upload photos.
import { connectStorageEmulator, getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage";
import { app, useEmulators } from "./firebase.js";

export const storage = getStorage(app);
if (useEmulators) connectStorageEmulator(storage, "127.0.0.1", 9199);

const urls = new Map();

/** A photo's download URL, fetched once per path for the whole visit. */
export function photoUrl(path) {
  if (!urls.has(path)) {
    const p = getDownloadURL(ref(storage, path));
    p.catch(() => urls.delete(path)); // let a failed lookup be tried again
    urls.set(path, p);
  }
  return urls.get(path);
}

/** Uploads a JPEG to `path`. */
export const uploadJpeg = (path, blob) => uploadBytes(ref(storage, path), blob, { contentType: "image/jpeg" });
