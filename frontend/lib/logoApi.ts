/**
 * API-origin resolution for the church logo feature.
 *
 * - There is deliberately NO hard-coded fallback URL: if NEXT_PUBLIC_API_URL is
 *   missing or invalid, logo uploads are disabled instead of silently going to
 *   another backend (for example Production).
 * - When the admin page itself is opened from a local/LAN host, uploads are only
 *   allowed to a local/LAN API, so a local session can never send logos to a
 *   hosted (QA/Production) API by mistake.
 */

export type LogoApiOrigin =
  | { ok: true; origin: string; apiHost: string }
  | { ok: false; reason: string };

/** localhost, *.localhost, loopback, and private (RFC 1918) IPv4 LAN addresses. */
export function isLocalOrLanHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return false;
  if (h === 'localhost' || h.endsWith('.localhost') || h === '::1') return true;
  if (/^127\.\d+\.\d+\.\d+$/.test(h)) return true;
  if (/^10\.\d+\.\d+\.\d+$/.test(h)) return true;
  if (/^192\.168\.\d+\.\d+$/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(h)) return true;
  return false;
}

export function resolveLogoApiOrigin(pageHostname?: string): LogoApiOrigin {
  const raw = (process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!raw) {
    return {
      ok: false,
      reason: 'Logo upload is disabled: NEXT_PUBLIC_API_URL is not configured for this frontend.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, reason: 'Logo upload is disabled: NEXT_PUBLIC_API_URL is not a valid URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Logo upload is disabled: NEXT_PUBLIC_API_URL must use http or https.' };
  }

  if (pageHostname && isLocalOrLanHostname(pageHostname) && !isLocalOrLanHostname(parsed.hostname)) {
    return {
      ok: false,
      reason: `Logo upload is blocked: this local admin session is configured to send uploads to ${parsed.host}, which is not a local backend.`,
    };
  }

  // Keep any path prefix, but drop a trailing "/api" (routes below add it explicitly).
  const origin = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '').replace(/\/api$/i, '');
  return { ok: true, origin, apiHost: parsed.host };
}

/** Turn a stored Church.logoUrl into an <img> src, or null to show the default icon. */
export function resolveLogoSrc(logoUrl: string | null | undefined, apiOrigin: string | null): string | null {
  if (!logoUrl) return null;
  if (logoUrl.startsWith('/uploads/')) {
    return apiOrigin ? `${apiOrigin}${logoUrl}` : null;
  }
  if (/^https?:\/\//i.test(logoUrl)) return logoUrl;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(logoUrl)) return logoUrl;
  return null;
}
