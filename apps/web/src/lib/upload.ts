/**
 * Shrinks a picture in the browser to a small square JPEG and returns it as a data URL.
 * Avatars and team logos are stored directly in Firestore, so no paid file storage is needed.
 */
export async function imageToDataUrl(file: File, size = 160): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Choose a PNG, JPG or WebP picture.');
  if (file.size > 15 * 1024 * 1024) throw new Error('That picture is too large. Choose one under 15 MB.');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Could not read that picture.'); });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.8);
}
