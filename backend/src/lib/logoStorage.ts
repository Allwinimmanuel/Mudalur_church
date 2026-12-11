import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

/**
 * Local-disk storage for church logos (local demo / QA only).
 * NOTE: On Render Free the filesystem is ephemeral, so files written here
 * do not survive restarts or redeploys.
 */
export const LOGO_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'church-logos');
export const LOGO_PUBLIC_PREFIX = '/uploads/church-logos/';

/** Maximum decoded image size accepted for a church logo. */
export const MAX_LOGO_BYTES = 5 * 1024 * 1024;

/**
 * JSON body limit for the logo upload route only. A 5 MiB image becomes
 * ~6.67 MiB once base64-encoded, plus the data-URL prefix and JSON envelope,
 * so the global 5 MB JSON limit would reject valid logos before validation.
 */
export const LOGO_UPLOAD_JSON_LIMIT_BYTES = 7 * 1024 * 1024;

export type LogoFormat = 'jpg' | 'png' | 'webp';

export class LogoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LogoValidationError';
  }
}

export interface ValidatedLogo {
  format: LogoFormat;
  buffer: Buffer;
}

export interface SavedLogoResult {
  relativeUrl: string;
  fullPath: string;
}

const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;
const LOGO_FILENAME_RE = /^church-(\d+)-\d+-[a-f0-9]{12}\.(jpg|png|webp)$/;
const LEGACY_LOGO_FILENAME_RE = /^church-(\d+)-\d+\.(jpg|png|webp)$/;

/** Identify the real image type from its leading bytes (magic numbers). */
export function detectLogoFormat(buffer: Buffer): LogoFormat | null {
  if (
    buffer.length >= 16 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) &&
    buffer.subarray(12, 16).toString('ascii') === 'IHDR'
  ) {
    return 'png';
  }
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    buffer.length >= 16 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(buffer.subarray(12, 16).toString('ascii'))
  ) {
    return 'webp';
  }
  return null;
}

/**
 * Validate a base64 data URL: declared type must be JPG/PNG/WebP, decoded size
 * must be within MAX_LOGO_BYTES, and the actual bytes must match the declared type.
 */
export function decodeLogoDataUrl(imageDataUrl: unknown): ValidatedLogo {
  if (typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
    throw new LogoValidationError('A valid image is required.');
  }
  const match = DATA_URL_RE.exec(imageDataUrl.trim());
  if (!match) {
    throw new LogoValidationError('Only JPG, JPEG, PNG, and WebP images are supported.');
  }

  const declared: LogoFormat = match[1].toLowerCase() === 'png'
    ? 'png'
    : match[1].toLowerCase() === 'webp'
      ? 'webp'
      : 'jpg';
  const base64 = match[2];
  if (base64.length % 4 !== 0) {
    throw new LogoValidationError('Image data is not valid base64.');
  }

  // Reject oversize payloads before allocating the decoded buffer.
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const estimatedBytes = (base64.length / 4) * 3 - padding;
  if (estimatedBytes > MAX_LOGO_BYTES) {
    throw new LogoValidationError('Logo image must be 5 MB or smaller.');
  }

  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) {
    throw new LogoValidationError('A valid image is required.');
  }
  if (buffer.length > MAX_LOGO_BYTES) {
    throw new LogoValidationError('Logo image must be 5 MB or smaller.');
  }

  const detected = detectLogoFormat(buffer);
  if (!detected) {
    throw new LogoValidationError('The uploaded file is not a valid JPG, PNG, or WebP image.');
  }
  if (detected !== declared) {
    throw new LogoValidationError('The image content does not match its declared file type.');
  }

  return { format: detected, buffer };
}

/** Write a validated logo for a church. Never overwrites an existing file. */
export function saveChurchLogo(churchId: number, logo: ValidatedLogo): SavedLogoResult {
  if (!Number.isInteger(churchId) || churchId <= 0) {
    throw new Error('Invalid church ID for logo storage.');
  }
  fs.mkdirSync(LOGO_UPLOAD_ROOT, { recursive: true });
  const filename = `church-${churchId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${logo.format}`;
  const fullPath = path.join(LOGO_UPLOAD_ROOT, filename);
  fs.writeFileSync(fullPath, logo.buffer, { flag: 'wx' });
  return { relativeUrl: `${LOGO_PUBLIC_PREFIX}${filename}`, fullPath };
}

/**
 * Delete a locally stored logo file. Only files inside LOGO_UPLOAD_ROOT that
 * follow the logo naming scheme are eligible, and when churchId is given the
 * file must belong to that church. Returns true if a file was removed.
 */
export function deleteChurchLogoFile(logoUrl: string | null | undefined, churchId?: number): boolean {
  if (!logoUrl || !logoUrl.startsWith(LOGO_PUBLIC_PREFIX)) return false;
  const filename = logoUrl.slice(LOGO_PUBLIC_PREFIX.length);
  if (filename !== path.basename(filename)) return false;

  const nameMatch = LOGO_FILENAME_RE.exec(filename) || LEGACY_LOGO_FILENAME_RE.exec(filename);
  if (!nameMatch) return false;
  if (churchId !== undefined && Number(nameMatch[1]) !== churchId) return false;

  const fullPath = path.resolve(LOGO_UPLOAD_ROOT, filename);
  if (!fullPath.startsWith(LOGO_UPLOAD_ROOT + path.sep)) return false;

  try {
    fs.unlinkSync(fullPath);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Failed to delete church logo file:', err);
    }
    return false;
  }
}
