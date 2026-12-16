import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { setGlobalOptions } from "firebase-functions/v2";
import { onDocumentDeleted, onDocumentWritten } from "firebase-functions/v2/firestore";
import { defineSecret } from "firebase-functions/params";
import { createClaudeAnalyzer, type Analyzer } from "./claude.js";
import { fakeAnalyzer } from "./fake.js";
import { processQueuedNote } from "./process.js";

initializeApp();

// Must match the region of the Firestore database (see docs/SETUP.md).
setGlobalOptions({ region: "asia-east1" });

const anthropicKey = defineSecret("ANTHROPIC_API_KEY");

function analyzer(): Analyzer {
  // Local emulator runs can skip the paid API call with FAKE_CLAUDE=1.
  if (process.env.FUNCTIONS_EMULATOR === "true" && process.env.FAKE_CLAUDE === "1") {
    return fakeAnalyzer;
  }
  return createClaudeAnalyzer(anthropicKey.value());
}

/** Runs the analysis when the app marks a note as "queued". */
export const analyzeNote = onDocumentWritten(
  {
    document: "users/{uid}/notes/{noteId}",
    secrets: [anthropicKey],
    timeoutSeconds: 540,
    memory: "512MiB",
  },
  async (event) => {
    const after = event.data?.after;
    if (!after?.exists || after.get("status") !== "queued") return;

    const { uid, noteId } = event.params;
    const bucket = getStorage().bucket();
    await processQueuedNote(
      {
        db: getFirestore(),
        download: async (path) => (await bucket.file(path).download())[0],
        getEmail: async (id) => (await getAuth().getUser(id)).email,
        analyzer: analyzer(),
      },
      uid,
      noteId,
    );
  },
);

/** Removes a note's photos from Storage when the note is deleted. */
export const cleanupNote = onDocumentDeleted("users/{uid}/notes/{noteId}", async (event) => {
  const { uid, noteId } = event.params;
  await getStorage()
    .bucket()
    .deleteFiles({ prefix: `users/${uid}/notes/${noteId}/` });
});
