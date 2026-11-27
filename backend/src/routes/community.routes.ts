import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// Birthdays: today & upcoming (respecting member privacy)
router.get('/birthdays/today', requireAuth, async (_req: Request, res: Response) => {
  try {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();

    const birthdays = await prisma.birthday.findMany({
      where: { birthMonth: month, birthDay: day, isVisible: true },
      include: { member: { select: { id: true, fullName: true, memberCode: true, village: true } } },
    });
    res.json(birthdays);
  } catch (err) {
    console.error('today birthdays error:', err);
    res.status(500).json({ error: 'Failed to fetch today birthdays' });
  }
});

router.get('/birthdays/upcoming', requireAuth, async (_req: Request, res: Response) => {
  try {
    const month = new Date().getMonth() + 1;
    const birthdays = await prisma.birthday.findMany({
      where: { birthMonth: month, isVisible: true },
      include: { member: { select: { id: true, fullName: true, memberCode: true, village: true } } },
      orderBy: { birthDay: 'asc' },
    });
    res.json(birthdays);
  } catch (err) {
    console.error('upcoming birthdays error:', err);
    res.status(500).json({ error: 'Failed to fetch upcoming birthdays' });
  }
});

router.get('/anniversaries/upcoming', requireAuth, async (_req: Request, res: Response) => {
  try {
    const month = new Date().getMonth() + 1;
    const anniversaries = await prisma.anniversary.findMany({
      where: { annivMonth: month, isVisible: true },
      include: { member: { select: { id: true, fullName: true, spouseName: true } } },
      orderBy: { annivDay: 'asc' },
    });
    res.json(anniversaries);
  } catch (err) {
    console.error('upcoming anniversaries error:', err);
    res.status(500).json({ error: 'Failed to fetch upcoming anniversaries' });
  }
});

// Announcements
router.get('/announcements', async (_req: Request, res: Response) => {
  try {
    const announcements = await prisma.announcement.findMany({
      orderBy: { publishedAt: 'desc' },
      take: 30,
    });
    res.json(announcements);
  } catch (err) {
    console.error('get announcements error:', err);
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

router.post(
  '/announcements',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { title, content, category, targetAudience, isUrgent } = req.body;
      const announcement = await prisma.announcement.create({
        data: {
          title,
          content,
          category: category || 'General',
          targetAudience: targetAudience || 'ALL',
          isUrgent: Boolean(isUrgent),
        },
      });
      res.status(201).json(announcement);
    } catch (err) {
      console.error('create announcement error:', err);
      res.status(500).json({ error: 'Failed to publish announcement' });
    }
  }
);

// Prayer Requests
router.get('/prayer-requests', requireAuth, async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'CHURCH_ADMIN';
    const requests = await prisma.prayerRequest.findMany({
      where: isAdmin ? {} : { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(requests);
  } catch (err) {
    console.error('get prayer requests error:', err);
    res.status(500).json({ error: 'Failed to fetch prayer requests' });
  }
});

router.post('/prayer-requests', requireAuth, async (req: Request, res: Response) => {
  try {
    const { requester, requestText, isPrivate } = req.body;
    const item = await prisma.prayerRequest.create({
      data: {
        userId: req.user!.userId,
        requester: requester || req.user!.fullName,
        requestText,
        isPrivate: isPrivate !== undefined ? Boolean(isPrivate) : true,
      },
    });
    res.status(201).json(item);
  } catch (err) {
    console.error('create prayer request error:', err);
    res.status(500).json({ error: 'Failed to submit prayer request' });
  }
});

router.put(
  '/prayer-requests/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { status, assignedTo } = req.body;
      const updated = await prisma.prayerRequest.update({
        where: { id: Number(req.params.id) },
        data: { status, assignedTo },
      });
      res.json(updated);
    } catch (err) {
      console.error('update prayer request error:', err);
      res.status(500).json({ error: 'Failed to update prayer request' });
    }
  }
);

export default router;
