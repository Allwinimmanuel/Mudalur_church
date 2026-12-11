import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { resolveAuthorizedChurchId } from '../middleware/churchAuth';

const router = Router();

// Church staff see every record in their authorized church. Ordinary members only
// see what the public site shows (published / approved / live content) plus their
// own prayer requests, so private requests and drafts never reach other members.
const STAFF_ROLES = new Set(['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR']);
function isStaff(req: Request): boolean {
  return Boolean(req.user && STAFF_ROLES.has(req.user.role));
}

// 1. Events (tenant-scoped)
router.get('/tenant/events', requireAuth, async (req: Request, res: Response) => {
  const churchId = await resolveAuthorizedChurchId(req);
  if (churchId === null) {
    res.status(403).json({ message: 'Access denied for this church.' });
    return;
  }
  const events = await prisma.event.findMany({
    where: {
      ...(churchId !== undefined ? { churchId } : {}),
      ...(isStaff(req) ? {} : { isPublished: true }),
    },
    orderBy: { startDate: 'asc' },
  });
  res.json({ events });
});

// 2. Announcements (tenant-scoped)
router.get('/tenant/announcements', requireAuth, async (req: Request, res: Response) => {
  const churchId = await resolveAuthorizedChurchId(req);
  if (churchId === null) {
    res.status(403).json({ message: 'Access denied for this church.' });
    return;
  }
  const now = new Date();
  const announcements = await prisma.announcement.findMany({
    where: {
      ...(churchId !== undefined ? { churchId } : {}),
      ...(isStaff(req)
        ? {}
        : { publishedAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }),
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ announcements });
});

// 3. Prayer Requests (tenant-scoped)
router.get('/tenant/prayer-requests', requireAuth, async (req: Request, res: Response) => {
  const churchId = await resolveAuthorizedChurchId(req);
  if (churchId === null) {
    res.status(403).json({ message: 'Access denied for this church.' });
    return;
  }
  const requests = await prisma.prayerRequest.findMany({
    where: {
      ...(churchId !== undefined ? { churchId } : {}),
      ...(isStaff(req) ? {} : { userId: req.user!.userId }),
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ requests });
});

// 4. Worship Schedules (tenant-scoped)
router.get('/tenant/worship-schedules', requireAuth, async (req: Request, res: Response) => {
  const churchId = await resolveAuthorizedChurchId(req);
  if (churchId === null) {
    res.status(403).json({ message: 'Access denied for this church.' });
    return;
  }
  const schedules = await prisma.worshipSchedule.findMany({
    where: churchId !== undefined ? { churchId } : undefined,
    orderBy: { id: 'asc' },
  });
  res.json({ schedules });
});

// 5. Gallery (tenant-scoped)
router.get('/tenant/gallery', requireAuth, async (req: Request, res: Response) => {
  const churchId = await resolveAuthorizedChurchId(req);
  if (churchId === null) {
    res.status(403).json({ message: 'Access denied for this church.' });
    return;
  }
  const items = await prisma.gallery.findMany({
    where: {
      ...(churchId !== undefined ? { churchId } : {}),
      ...(isStaff(req) ? {} : { status: 'APPROVED' as const }),
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ items });
});

export default router;
