import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * Storage abstraction for Church Documents.
 *
 * NOTE: This implementation writes to the local filesystem (`storage/documents`)
 * for local/test environments. Production deployments on ephemeral containers
 * (e.g. Render) should replace this adapter with persistent object storage
 * (S3, Azure Blob, or GCS) before enabling production document uploads.
 */
const BASE_DIR = path.resolve(process.cwd(), 'storage', 'documents');

export function sanitizeFileName(name: string): string {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function buildStorageKey(churchId: number, originalName: string): string {
  const safe = sanitizeFileName(originalName);
  const rand = crypto.randomBytes(8).toString('hex');
  return `${churchId}/${Date.now()}-${rand}-${safe}`;
}

export function resolveSafePath(storageKey: string): string {
  const resolved = path.resolve(BASE_DIR, storageKey);
  if (!resolved.startsWith(BASE_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

export async function saveDocumentBuffer(storageKey: string, buffer: Buffer): Promise<void> {
  const target = resolveSafePath(storageKey);
  await fs.promises.mkdir(path.dirname(target), { recursive: true });
  await fs.promises.writeFile(target, buffer);
}

export async function readDocumentBuffer(storageKey: string): Promise<Buffer> {
  const target = resolveSafePath(storageKey);
  return fs.promises.readFile(target);
}

export async function deleteDocumentFile(storageKey: string): Promise<void> {
  try {
    const target = resolveSafePath(storageKey);
    await fs.promises.unlink(target);
  } catch {
    // Ignore if already removed
  }
}
