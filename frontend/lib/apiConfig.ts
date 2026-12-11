/**
 * Single source of truth for the backend API location used by the admin website.
 *
 * Configure it with NEXT_PUBLIC_API_URL (with or without a trailing "/api"):
 *   NEXT_PUBLIC_API_URL=https://api.example.com
 *   NEXT_PUBLIC_API_URL=https://api.example.com/api
 *
 * When the variable is missing:
 * - development / local builds use the local backend (http://localhost:5000),
 *   so a local session can never silently write to the production database;
 * - production builds keep the legacy hosted fallback below and log an error,
 *   so an existing deployment does not break. Removing this fallback (failing
 *   closed) is a deployment decision: confirm NEXT_PUBLIC_API_URL is set in every
 *   hosting environment first.
 *
 * NEXT_PUBLIC_* values are inlined at build time, so changing the variable
 * requires a rebuild/redeploy of the frontend.
 */

const DEVELOPMENT_FALLBACK_ORIGIN = 'http://localhost:5000';
const LEGACY_PRODUCTION_FALLBACK_ORIGIN = 'https://mudalur-church.onrender.com';

/** Strips whitespace, trailing slashes and a trailing "/api" segment. */
export function normalizeApiOrigin(raw: string | undefined | null): string {
  let value = (raw || '').trim();
  value = value.replace(/\/+$/, '');
  value = value.replace(/\/api$/i, '');
  return value.replace(/\/+$/, '');
}

const configuredOrigin = normalizeApiOrigin(process.env.NEXT_PUBLIC_API_URL);
const isProductionBuild = process.env.NODE_ENV === 'production';

/** True when NEXT_PUBLIC_API_URL was provided at build time. */
export const IS_API_URL_CONFIGURED = configuredOrigin !== '';

/** Backend origin without "/api", e.g. https://api.example.com */
export const API_ORIGIN: string =
  configuredOrigin || (isProductionBuild ? LEGACY_PRODUCTION_FALLBACK_ORIGIN : DEVELOPMENT_FALLBACK_ORIGIN);

/** Backend API base including "/api", e.g. https://api.example.com/api */
export const API_BASE_URL = `${API_ORIGIN}/api`;

if (!IS_API_URL_CONFIGURED && isProductionBuild && typeof window !== 'undefined') {
  console.error(
    `[apiConfig] NEXT_PUBLIC_API_URL is not set for this build; falling back to ${API_ORIGIN}. ` +
      'Set NEXT_PUBLIC_API_URL in the hosting environment and redeploy.'
  );
}
