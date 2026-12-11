import path from 'path';

export const LOGO_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'church-logos');
export const MAX_LOGO_BYTES = 5 * 1024 * 1024;
export const LOGO_UPLOAD_JSON_LIMIT_BYTES = 8 * 1024 * 1024;

export class LogoValidationError extends Error {}

export interface ValidatedLogo {
  ext: string;
  buffer: Buffer;
  dataUrl: string;
}

export interface SavedLogoResult {
  relativeUrl: string;
}

export function decodeLogoDataUrl(raw: unknown): ValidatedLogo {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new LogoValidationError('A valid image is required.');
  }
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(raw.trim());
  if (!match) {
    throw new LogoValidationError('Only JPG, JPEG, PNG, and WebP images are supported.');
  }
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_LOGO_BYTES) {
    throw new LogoValidationError('Logo image must be 5 MB or smaller.');
  }
  return { ext, buffer, dataUrl: raw.trim() };
}

export function saveChurchLogo(_churchId: number, image: ValidatedLogo): SavedLogoResult {
  // Store validated data URL in MySQL Church.logoUrl so logos persist across Render Free restarts/spin-downs
  return { relativeUrl: image.dataUrl };
}

export function deleteChurchLogoFile(_logoUrl?: string | null, _churchId?: number): void {
  // No-op when logos are persisted in MySQL
}
