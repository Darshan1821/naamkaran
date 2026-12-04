/** Max data: URL length stored in Firestore (the rules allow 160 KiB; a document can hold 1 MiB). */
export const MAX_COVER_CHARS = 160 * 1024;

/**
 * Resizes and compresses a photo in the browser to a small WebP (or JPEG) data: URL, so it can be
 * stored inline on the Spark plan (no Cloud Storage). Steps down quality, then size, until it fits.
 */
export async function compressImage(file: Blob, maxChars = MAX_COVER_CHARS): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser can’t process photos.');
    const webp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
    const type = webp ? 'image/webp' : 'image/jpeg';
    for (const side of [1280, 1024, 800, 640]) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const q of [0.82, 0.72, 0.6, 0.5]) {
        const url = canvas.toDataURL(type, q);
        if (url.length <= maxChars) return url;
      }
    }
    throw new Error('This photo is too detailed to store. Please try another one.');
  } finally {
    bitmap.close();
  }
}
