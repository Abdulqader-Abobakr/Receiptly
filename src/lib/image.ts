const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'];
const MAX_BYTES = 2 * 1024 * 1024;

export type LogoError = 'type' | 'size' | 'read';

/**
 * Read an uploaded logo and downscale it to at most `maxSize` px, returning a
 * PNG data URL (keeps transparency). SVGs are rasterised so PDF capture works
 * consistently.
 */
export async function processLogo(file: File, maxSize = 360): Promise<string> {
  if (!ACCEPTED.includes(file.type)) throw new LogoUploadError('type');
  if (file.size > MAX_BYTES) throw new LogoUploadError('size');

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new LogoUploadError('read'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new LogoUploadError('read'));
    el.src = dataUrl;
  });

  const w = img.naturalWidth || maxSize;
  const h = img.naturalHeight || maxSize;
  const scale = Math.min(1, maxSize / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

export class LogoUploadError extends Error {
  constructor(public readonly reason: LogoError) {
    super(`Logo upload failed: ${reason}`);
  }
}
