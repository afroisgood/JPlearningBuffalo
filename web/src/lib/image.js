// Photos are shrunk before upload: Claude reads images up to about 1568px on
// the long edge, so larger ones only cost upload time and storage.
const MAX_EDGE = 1568;

export async function resizeImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`無法讀取「${file.name}」，請改用 JPG 或 PNG 照片。`);
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error(`無法處理「${file.name}」。`);
  return blob;
}
