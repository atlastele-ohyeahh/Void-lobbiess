import { badRequest } from './errors.js';

const MAX_IMAGE_BYTES = 30 * 1024;

const IMAGE_SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  'image/png': (bytes) =>
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (bytes) =>
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff,
  'image/webp': (bytes) =>
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP',
};

/**
 * Validates a small raster-image data URL received from the browser.
 * Returns the original data URL so it can be stored directly in Firestore.
 *
 * SVG and other formats are intentionally rejected: accepting arbitrary SVG
 * can introduce active content when the value is later rendered by a client.
 */
export function validateImageDataUrl(value: string): string {
  if (typeof value !== 'string') {
    throw badRequest('Image must be a base64 data URL');
  }

  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) {
    throw badRequest('Unsupported image format. Use PNG, JPEG, or WebP.');
  }

  const mimeType = match[1]!;
  const encoded = match[2]!;

  // Reject malformed base64 rather than allowing Buffer.from() to ignore
  // invalid characters or silently accept truncated input.
  if (encoded.length % 4 !== 0) {
    throw badRequest('Invalid image data');
  }

  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw badRequest('Image must be smaller than 30 KB');
  }

  if (bytes.toString('base64') !== encoded) {
    throw badRequest('Invalid image data');
  }

  const hasValidSignature = IMAGE_SIGNATURES[mimeType]?.(bytes) ?? false;
  if (!hasValidSignature) {
    throw badRequest('Image contents do not match the declared format');
  }

  return value;
}
