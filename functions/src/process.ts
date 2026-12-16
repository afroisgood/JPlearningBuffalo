import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { describeError, type Analyzer, type NoteImage } from "./claude.js";

export const MAX_IMAGES_PER_NOTE = 6;
/** Longest typed note, in characters. */
export const MAX_TEXT_CHARS = 8000;
export const DEFAULT_DAILY_LIMIT = 10;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface StoredImage {
  path: string;
  contentType: string;
}

export interface Deps {
  db: Firestore;
  /** Reads an object from Cloud Storage. */
  download: (path: string) => Promise<Buffer>;
  /** Returns the user's sign-in email, or undefined. */
  getEmail: (uid: string) => Promise<string | undefined>;
  analyzer: Analyzer;
  now?: Date;
}

/** The calendar day in Taiwan, used to key daily usage. */
export function dateKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function validImages(value: unknown, uid: string, noteId: string): StoredImage[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_IMAGES_PER_NOTE) return null;
  const prefix = `users/${uid}/notes/${noteId}/`;
  for (const img of value) {
    if (
      !img ||
      typeof img.path !== "string" ||
      !img.path.startsWith(prefix) ||
      img.path.includes("..") ||
      !ALLOWED_TYPES.includes(img.contentType)
    ) {
      return null;
    }
  }
  return value as StoredImage[];
}

/** A typed note's text, trimmed, or null if it is empty or too long. */
export function validText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= 1 && text.length <= MAX_TEXT_CHARS ? text : null;
}

async function fail(ref: FirebaseFirestore.DocumentReference, code: string, message: string) {
  await ref.update({
    status: "error",
    errorCode: code,
    errorMessage: message,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

/**
 * Analyzes a note whose status is "queued": checks the allowlist and daily
 * limit, sends its photos (or typed text) to Claude and stores the result on
 * the note. A typed note counts as one photo toward the daily limit.
 */
export async function processQueuedNote(deps: Deps, uid: string, noteId: string): Promise<void> {
  const { db } = deps;
  const noteRef = db.doc(`users/${uid}/notes/${noteId}`);

  const email = (await deps.getEmail(uid))?.toLowerCase();
  const allowed = email ? (await db.doc(`allowlist/${email}`).get()).exists : false;
  if (!allowed) {
    await fail(noteRef, "forbidden", "這個帳號不在白名單中，無法使用分析功能。");
    return;
  }

  const day = dateKey(deps.now ?? new Date());
  const usageRef = db.doc(`users/${uid}/usage/${day}`);

  // Claim the note and reserve quota in one transaction, so a note is never
  // analyzed twice and the daily limit holds under concurrent uploads.
  const claim = await db.runTransaction(async (tx) => {
    const [note, usage, settings] = await Promise.all([
      tx.get(noteRef),
      tx.get(usageRef),
      tx.get(db.doc("config/settings")),
    ]);
    if (!note.exists || note.get("status") !== "queued") return { kind: "skip" as const };

    const typed = note.get("source") === "text";
    const images = typed ? [] : validImages(note.get("images"), uid, noteId);
    const text = typed ? validText(note.get("text")) : null;
    if (!images || (typed && !text)) {
      tx.update(noteRef, {
        status: "error",
        errorCode: "invalid",
        errorMessage: typed
          ? `文字筆記需要 1 到 ${MAX_TEXT_CHARS} 個字。`
          : `照片資料有誤，每篇筆記需有 1 到 ${MAX_IMAGES_PER_NOTE} 張照片。`,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { kind: "skip" as const };
    }
    const cost = typed ? 1 : images.length;

    const limit = Number(settings.get("dailyLimit") ?? DEFAULT_DAILY_LIMIT);
    const used = Number(usage.get("count") ?? 0);
    if (used + cost > limit) {
      tx.update(noteRef, {
        status: "error",
        errorCode: "limit",
        errorMessage: `已達今日分析上限（每天 ${limit} 張，今天已用 ${used} 張）。明天再試，或請管理員調整上限。`,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { kind: "skip" as const };
    }

    tx.set(usageRef, { count: used + cost }, { merge: true });
    tx.update(noteRef, {
      status: "analyzing",
      errorCode: FieldValue.delete(),
      errorMessage: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {
      kind: "claimed" as const,
      images,
      text,
      cost,
      title: note.get("title") as string | undefined,
    };
  });

  if (claim.kind === "skip") return;

  try {
    const images: NoteImage[] = await Promise.all(
      claim.images.map(async (img) => ({
        mediaType: img.contentType as NoteImage["mediaType"],
        base64: (await deps.download(img.path)).toString("base64"),
      })),
    );

    const result = await deps.analyzer({ images, text: claim.text ?? undefined }, claim.title?.trim() || undefined);
    // A typed note's "transcript" is simply what the user typed.
    if (claim.text) result.analysis.transcript = claim.text;

    await noteRef.update({
      status: "done",
      title: claim.title?.trim() || result.analysis.title,
      jlptLevels: result.analysis.jlptLevels,
      analysis: result.analysis,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      analyzedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    const message = describeError(err);
    logger.error("analysis failed", {
      uid,
      noteId,
      message,
      error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    });
    // Give the quota back: the user did not get a result.
    await usageRef.set({ count: FieldValue.increment(-claim.cost) }, { merge: true });
    await fail(noteRef, "failed", message);
  }
}
