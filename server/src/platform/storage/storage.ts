import { randomUUID } from 'node:crypto';
import { provider } from './provider';

/** Image uploads. All validation lives here so every provider gets the same rules. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const TYPES: Record<string, { ext: string; magic: number[] }> = {
  'image/jpeg': { ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
  'image/png': { ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47] },
  'image/webp': { ext: 'webp', magic: [0x52, 0x49, 0x46, 0x46] }, // "RIFF"
};

export class StorageError extends Error {
  status = 400;
}

export async function saveImage(opts: { folder: string; data: Buffer; contentType: string }) {
  const type = TYPES[opts.contentType];
  if (!type) throw new StorageError('Only JPEG, PNG or WebP images are allowed');
  if (opts.data.length === 0 || opts.data.length > MAX_IMAGE_BYTES)
    throw new StorageError('Image must be under 5 MB');
  if (!type.magic.every((byte, i) => opts.data[i] === byte))
    throw new StorageError('File contents do not match its type');

  const safeFolder = opts.folder.replace(/[^a-z0-9-_]/gi, '');
  const key = `${safeFolder}/${randomUUID()}.${type.ext}`;
  const url = await provider.upload(key, opts.data, opts.contentType);
  return { key, url };
}

export async function deleteImage(key: string) {
  await provider.remove(key);
}

/** Run once per project: makes sure the place images are stored exists. */
export async function ensureStorage() {
  return provider.ensureBucket();
}
