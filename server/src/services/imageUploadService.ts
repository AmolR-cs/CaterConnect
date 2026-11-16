import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import crypto from 'node:crypto';

import { validationError } from '../middleware/errors.js';
import { updateCatererImagePath } from '../repositories/caterers.js';

const UPLOADS_DIR = resolve(process.cwd(), 'uploads', 'caterers');
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedImageFormat = 'jpeg' | 'png' | 'webp';

interface DetectedImage {
  format: AllowedImageFormat;
  extension: string;
  buffer: Buffer;
}

/**
 * Validates magic bytes (file signature) of the buffer to ensure the image is a valid JPEG, PNG, or WebP.
 * Strictly prevents disguised executable or arbitrary file uploads.
 */
export function detectImageFormat(buffer: Buffer): DetectedImage {
  if (buffer.length < 12) {
    throw validationError({ image: ['Uploaded file is too small to be a valid image.'] });
  }

  // JPEG: starts with FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { format: 'jpeg', extension: 'jpg', buffer };
  }

  // PNG: starts with 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { format: 'png', extension: 'png', buffer };
  }

  // WebP: RIFF ... WEBP
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { format: 'webp', extension: 'webp', buffer };
  }

  throw validationError({
    image: ['Invalid file format. Only JPEG, PNG, and WebP images are permitted.'],
  });
}

/**
 * Parses a base64 image data URI or raw base64 string.
 */
export function parseBase64Image(payload: string): Buffer {
  const matches = payload.match(/^data:image\/([a-zA-Z+]+);base64,(.+)$/);
  const base64Data = matches ? matches[2] : payload;

  try {
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0) {
      throw new Error('Empty buffer');
    }
    return buffer;
  } catch {
    throw validationError({ image: ['Invalid base64 image data.'] });
  }
}

/**
 * Handles image upload for an authenticated caterer.
 */
export async function uploadCatererImage(userId: number, base64Payload: string): Promise<string> {
  const buffer = parseBase64Image(base64Payload);

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw validationError({
      image: [`Image file size (${(buffer.length / (1024 * 1024)).toFixed(2)} MB) exceeds the 5 MB limit.`],
    });
  }

  const { extension } = detectImageFormat(buffer);

  if (!existsSync(UPLOADS_DIR)) {
    await mkdir(UPLOADS_DIR, { recursive: true });
  }

  const safeFileName = `caterer-${userId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${extension}`;
  const filePath = join(UPLOADS_DIR, safeFileName);

  await writeFile(filePath, buffer);

  const publicPath = `/uploads/caterers/${safeFileName}`;
  await updateCatererImagePath(userId, publicPath);

  return publicPath;
}

/**
 * Handles image removal for an authenticated caterer.
 */
export async function removeCatererImage(userId: number, currentImagePath?: string | null): Promise<void> {
  await updateCatererImagePath(userId, null);

  // If the image was in /uploads/caterers/, safely clean up disk storage
  if (currentImagePath && currentImagePath.startsWith('/uploads/caterers/')) {
    const fileName = currentImagePath.replace('/uploads/caterers/', '');
    // Prevent directory traversal
    if (/^[A-Za-z0-9._-]+$/.test(fileName)) {
      const fullPath = join(UPLOADS_DIR, fileName);
      try {
        if (existsSync(fullPath)) {
          await unlink(fullPath);
        }
      } catch {
        // Swallowed — deletion of disk file is best-effort
      }
    }
  }
}
