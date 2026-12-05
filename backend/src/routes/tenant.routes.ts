import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { resolveAuthorizedChurchId } from '../middleware/churchAuth';

const router = Router();

// 1. Events (tenant-scoped)
router.get('/tenant/events', requireAuth, async (req: Request, res: Response) => {
  const churchId = await resolveAuthorizedChurchId(req);
  if (churchId === null) {
    res.status(403).json({ message: 'Access denied for this church.' });
    return;
  }
  const events = await prisma.event.findMany({
    where: churchId !== undefined ? { churchId } : undefined,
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
  const announcements = await prisma.announcement.findMany({
    where: churchId !== undefined ? { churchId } : undefined,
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
    where: churchId !== undefined ? { churchId } : undefined,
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
    where: churchId !== undefined ? { churchId } : undefined,
    orderBy: { createdAt: 'desc' },
  });
  res.json({ items });
});

export default router;
