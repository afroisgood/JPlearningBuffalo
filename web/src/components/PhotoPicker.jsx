import { useEffect, useRef, useState } from "react";
import { readablePhoto } from "../lib/heic.js";
import { resizeImage } from "../lib/image.js";
import { uploadJpeg } from "../lib/storage.js";
import Icon from "./Icon.jsx";

/**
 * Photos picked for upload, as { file, url } with preview URLs, up to `room`
 * photos. HEIC photos are turned into JPEG where the browser cannot read them.
 */
export function usePhotos(room) {
  const [files, setFiles] = useState([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");

  // Free the preview URLs when leaving the page.
  const filesRef = useRef(files);
  filesRef.current = files;
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const add = async (list) => {
    setError("");
    const picked = Array.from(list ?? []).filter(
      (f) => f.type.startsWith("image/") || f.type === "" || /\.(heic|heif)$/i.test(f.name),
    );
    const free = room - filesRef.current.length;
    if (picked.length > free) setError(free > 0 ? `最多只能再加 ${free} 張照片。` : "照片已經到上限了。");
    const chosen = picked.slice(0, Math.max(0, free));
    if (!chosen.length) return;

    setReading(true);
    const added = [];
    const failed = [];
    for (const f of chosen) {
      try {
        const file = await readablePhoto(f);
        added.push({ file, url: URL.createObjectURL(file) });
      } catch (e) {
        failed.push(e.message);
      }
    }
    setReading(false);
    if (failed.length) setError(failed.join(" "));
    setFiles((prev) => [...prev, ...added]);
  };
  const remove = (i) => {
    URL.revokeObjectURL(filesRef.current[i].url);
    setFiles((prev) => prev.filter((_, j) => j !== i));
  };
  const move = (i, d) =>
    setFiles((prev) => {
      const next = [...prev];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  return { files, add, remove, move, reading, error, setError };
}

/**
 * Shrinks and uploads photos into the note's folder, one shrink at a time (a
 * full-size photo takes a lot of memory) while earlier ones upload. Returns
 * the stored images in order. `prefix` keeps the file names apart from
 * photos the note already has.
 */
export async function uploadPhotos(uid, noteId, files, { prefix = "", onProgress } = {}) {
  let sent = 0;
  const uploads = [];
  onProgress?.(0, files.length);
  for (let i = 0; i < files.length; i++) {
    const blob = await resizeImage(files[i].file);
    const path = `users/${uid}/notes/${noteId}/${prefix}${i}.jpg`;
    const upload = uploadJpeg(path, blob).then(() => {
      sent += 1;
      onProgress?.(sent, files.length);
      return { path, contentType: "image/jpeg" };
    });
    upload.catch(() => {}); // reported by Promise.all below, even if a later photo fails first
    uploads.push(upload);
  }
  return Promise.all(uploads);
}

/** Camera and gallery buttons plus previews that can be reordered or removed. */
export default function PhotoPicker({ photos, disabled, startIndex = 0 }) {
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);
  const off = disabled || photos.reading;
  const onPick = (e) => {
    photos.add(e.target.files);
    e.target.value = "";
  };
  return (
    <>
      <div className="upload-actions">
        <button type="button" className="button big" onClick={() => cameraInput.current.click()} disabled={off}>
          <Icon name="camera" size={22} /> 拍照
        </button>
        <button type="button" className="button big" onClick={() => galleryInput.current.click()} disabled={off}>
          <Icon name="image" size={20} /> 從相簿選擇
        </button>
        <input ref={cameraInput} type="file" accept="image/*,.heic,.heif" capture="environment" hidden onChange={onPick} />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          data-testid="gallery-input"
          onChange={onPick}
        />
      </div>
      {photos.reading && <p className="muted small">讀取照片…</p>}
      {photos.files.length > 0 && (
        <ol className="previews">
          {photos.files.map((f, i) => (
            <li key={f.url}>
              <img src={f.url} alt={`第 ${startIndex + i + 1} 張`} />
              <span className="preview-index">{startIndex + i + 1}</span>
              <div className="preview-tools">
                <button type="button" onClick={() => photos.move(i, -1)} disabled={i === 0 || off} aria-label="往前移">←</button>
                <button type="button" onClick={() => photos.remove(i)} disabled={off} aria-label="移除"><Icon name="close" size={14} /></button>
                <button type="button" onClick={() => photos.move(i, 1)} disabled={i === photos.files.length - 1 || off} aria-label="往後移">→</button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
