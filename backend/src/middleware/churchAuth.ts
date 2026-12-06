import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';

/**
 * Verifies that the authenticated user has an APPROVED, active membership
 * in the requested churchId (or holds an admin/pastor role).
 * Prevents members from accessing another church by spoofing churchId.
 */
export async function requireApprovedMembership(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const rawChurchId =
      req.query.churchId ?? req.params.churchId ?? req.body?.churchId;
    const churchId = Number(rawChurchId);

    if (!churchId || Number.isNaN(churchId)) {
      res.status(400).json({ message: 'Valid churchId is required.' });
      return;
    }

    const church = await prisma.church.findUnique({ where: { id: churchId } });
    if (!church?.isActive) {
      res.status(404).json({ message: 'Church not found or inactive.' });
      return;
    }

    const role = req.user.role || '';
    if (role === 'SUPER_ADMIN') {
      next();
      return;
    }

    // Both ordinary members and CHURCH_ADMIN / PASTOR must have an APPROVED
    // active membership in the requested churchId (prevents cross-church admin access).
    const membership = await prisma.memberChurch.findUnique({
      where: { userId_churchId: { userId: req.user.userId, churchId } },
    });

    if (!membership || !membership.isActive || membership.approvalStatus !== 'APPROVED') {
      res.status(403).json({
        message: 'Access denied. Approved membership for this church is required.',
      });
      return;
    }

    next();
  } catch {
    res.status(500).json({ message: 'Failed to verify church membership.' });
  }
}

/**
 * Resolves the authorized churchId for the current authenticated user.
 * - SUPER_ADMIN: uses requested churchId (or undefined for all).
 * - CHURCH_ADMIN / PASTOR / MEMBER: verifies requested churchId against
 *   APPROVED MemberChurch records; returns null if unauthorized.
 */
const RESERVED_PUBLIC_SUBDOMAINS = new Set(['www', 'localhost', '127', 'app', 'admin', 'super-admin', 'api']);

const extractSubdomain = (hostOrOrigin: string): string => {
  const hostname = hostOrOrigin.replace(/^https?:\/\//, '').split('/')[0].split(':')[0].trim().toLowerCase();
  const parts = hostname.split('.');
  if (parts.length >= 2 && parts[parts.length - 1] === 'localhost' && parts[0] !== 'localhost') {
    return parts[0];
  }
  if (parts.length >= 3 && !RESERVED_PUBLIC_SUBDOMAINS.has(parts[0])) {
    return parts[0];
  }
  return '';
};

/**
 * Resolves an active, approved Church ID from the request hostname.
 * - Never trusts client-supplied x-church-subdomain headers.
 * - Rejects conflicting Origin vs Host subdomains.
 * - Only accepts Origin subdomain when Host is the local API server (localhost/127.0.0.1)
 *   and Origin matches the strict *.localhost:3000 dev pattern.
 */
export async function resolvePublicChurchIdFromRequest(req: Request): Promise<number | null> {
  const hostHeader = String(req.headers.host || '').trim().toLowerCase();
  const originHeader = String(req.headers.origin || '').trim().toLowerCase();

  const hostSub = extractSubdomain(hostHeader);
  const originSub = originHeader ? extractSubdomain(originHeader) : '';

  if (hostSub && originSub && hostSub !== originSub) {
    return null;
  }

  let candidate = hostSub;
  if (!candidate && originHeader) {
    const hostNameOnly = hostHeader.split(':')[0];
    const isLocalApiHost = hostNameOnly === 'localhost' || hostNameOnly === '127.0.0.1';
    if (isLocalApiHost && /^http:\/\/[a-z0-9-]+\.localhost:3000$/i.test(originHeader)) {
      candidate = originSub;
    }
  }

  if (!candidate || RESERVED_PUBLIC_SUBDOMAINS.has(candidate) || !/^[a-z0-9-]+$/.test(candidate)) {
    return null;
  }

  const church = await prisma.church.findFirst({
    where: {
      isActive: true,
      registrationStatus: 'APPROVED',
      OR: [{ churchCode: candidate.toUpperCase() }, { city: candidate }],
    },
    select: { id: true },
  });

  return church?.id ?? null;
}

export async function resolveAuthorizedChurchId(
  req: Request
): Promise<number | null | undefined> {
  if (!req.user) return null;
  const raw = req.query.churchId ?? req.params.churchId ?? req.body?.churchId ?? req.headers['x-church-id'];
  const requested = raw !== undefined && raw !== '' ? Number(raw) : undefined;

  if (req.user.role === 'SUPER_ADMIN') {
    return requested && !Number.isNaN(requested) ? requested : undefined;
  }

  const memberships = await prisma.memberChurch.findMany({
    where: { userId: req.user.userId, approvalStatus: 'APPROVED', isActive: true },
    orderBy: [{ membershipType: 'asc' }, { createdAt: 'asc' }],
  });

  if (memberships.length === 0) return null;

  let resolvedChurchId: number;
  if (requested !== undefined && !Number.isNaN(requested)) {
    const match = memberships.find((m) => m.churchId === requested);
    if (!match) return null;
    resolvedChurchId = match.churchId;
  } else {
    resolvedChurchId = memberships[0].churchId;
  }

  const church = await prisma.church.findUnique({
    where: { id: resolvedChurchId },
    select: { isActive: true },
  });
  return church?.isActive ? resolvedChurchId : null;
}

/**
 * Middleware for legacy routes: if authenticated, validates requested churchId
 * via resolveAuthorizedChurchId(req) and blocks cross-church access with 403.
 */
export async function enforceTenantScope(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const churchId = await resolveAuthorizedChurchId(req);
    if (churchId === null) {
      res.status(403).json({ message: 'Access denied for this church.' });
      return;
    }
    (req as Request & { authorizedChurchId?: number }).authorizedChurchId = churchId;
    next();
  } catch {
    res.status(500).json({ message: 'Failed to verify church scope.' });
  }
}
