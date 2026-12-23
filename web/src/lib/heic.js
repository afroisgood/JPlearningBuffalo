// iPhone photos are often HEIC. Safari can read them, but Chrome, Android and
// Windows browsers cannot, so such a photo is turned into a JPEG here first.
// The decoder (about 1 MB) is only downloaded the first time it is needed.

const HEIC_NAME = /\.(heic|heif)$/i;
const HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];

/** Whether the file is HEIC/HEIF, by type, name or (for a file with no type) its header. */
export async function isHeicFile(file) {
  if (/^image\/hei[cf]/i.test(file.type) || HEIC_NAME.test(file.name ?? "")) return true;
  if (file.type) return false;
  try {
    const head = new Uint8Array(await file.slice(4, 12).arrayBuffer());
    const box = String.fromCharCode(...head.slice(0, 4));
    const brand = String.fromCharCode(...head.slice(4, 8));
    return box === "ftyp" && HEIC_BRANDS.includes(brand);
  } catch {
    return false;
  }
}

/** Whether this browser can decode the image by itself. */
async function canDecode(file) {
  try {
    (await createImageBitmap(file)).close();
    return true;
  } catch {
    return false;
  }
}

/**
 * The photo in a form the browser can read: a HEIC photo the browser cannot
 * decode becomes a JPEG; anything else is returned as it is.
 */
export async function readablePhoto(file) {
  if (!(await isHeicFile(file)) || (await canDecode(file))) return file;
  let blob;
  try {
    const { heicTo } = await import("heic-to");
    blob = await heicTo({ blob: file, type: "image/jpeg", quality: 0.92 });
  } catch {
    throw new Error(`無法轉換「${file.name}」這張 HEIC 照片，請改用 JPG 或 PNG。`);
  }
  return new File([blob], (file.name || "photo").replace(HEIC_NAME, "") + ".jpg", { type: "image/jpeg" });
}
