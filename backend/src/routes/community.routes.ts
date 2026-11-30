import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { PrayerStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { logActivity } from '../utils/audit';

const router = Router();

const prayerSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many prayer requests submitted. Please try again later.' },
});

const PRAYER_CATEGORIES = [
  'Church', 'Pastor', 'Families', 'Youth', 'Children',
  'Health', 'Mission', 'Community', 'Thanksgiving', 'Other',
];

interface PrayerPointItem {
  id: string;
  title: string;
  description: string;
  category: string;
  startDate: string;
  expiryDate?: string;
  priority: number;
  status: 'ACTIVE' | 'ANSWERED';
  isPublished: boolean;
  isArchived: boolean;
  createdAt: string;
}

async function readPrayerPoints(): Promise<PrayerPointItem[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: 'prayer_points_list' } });
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function savePrayerPoints(items: PrayerPointItem[]) {
  const value = JSON.stringify(items);
  await prisma.appSetting.upsert({
    where: { key: 'prayer_points_list' },
    update: { value },
    create: { key: 'prayer_points_list', value },
  });
}

// Public: published, non-archived, non-expired prayer points
router.get('/prayer-points', async (req: Request, res: Response) => {
  try {
    const { category, search } = req.query as Record<string, string>;
    const today = new Date().toISOString().slice(0, 10);
    const items = await readPrayerPoints();
    const filtered = items
      .filter((p) => p.isPublished && !p.isArchived && (!p.expiryDate || p.expiryDate >= today))
      .filter((p) => !category || category === 'All' || p.category === category)
      .filter((p) => {
        if (!search?.trim()) return true;
        const q = search.trim().toLowerCase();
        return p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      })
      .sort((a, b) => (b.priority - a.priority) || b.startDate.localeCompare(a.startDate));
    res.json(filtered);
  } catch (err) {
    console.error('get public prayer-points error:', err);
    res.status(500).json({ error: 'Failed to load prayer points' });
  }
});

// Admin / Pastor: all prayer points
router.get('/prayer-points/admin', requireAuth, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (_req: Request, res: Response) => {
  try {
    res.json(await readPrayerPoints());
  } catch (err) {
    console.error('get admin prayer-points error:', err);
    res.status(500).json({ error: 'Failed to load admin prayer points' });
  }
});

router.post('/prayer-points', requireAuth, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const { title, description, category = 'Church', startDate, expiryDate, priority = 1, status = 'ACTIVE', isPublished = false } = req.body;
    if (!title?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    const items = await readPrayerPoints();
    const item: PrayerPointItem = {
      id: `pp-${Date.now()}`,
      title: String(title).trim(),
      description: String(description).trim(),
      category: PRAYER_CATEGORIES.includes(category) ? category : 'Other',
      startDate: startDate ? String(startDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      expiryDate: expiryDate ? String(expiryDate).slice(0, 10) : undefined,
      priority: Number(priority) || 1,
      status: status === 'ANSWERED' ? 'ANSWERED' : 'ACTIVE',
      isPublished: Boolean(isPublished),
      isArchived: false,
      createdAt: new Date().toISOString(),
    };
    items.unshift(item);
    await savePrayerPoints(items);
    await logActivity({ userId: req.user?.userId, action: 'CREATE_PRAYER_POINT', entity: 'PrayerPoint', details: item.title, ipAddress: req.ip });
    res.status(201).json(item);
  } catch (err) {
    console.error('create prayer-point error:', err);
    res.status(500).json({ error: 'Failed to create prayer point' });
  }
});

router.put('/prayer-points/:id', requireAuth, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const items = await readPrayerPoints();
    const idx = items.findIndex((p) => p.id === req.params.id);
    if (idx === -1) { res.status(404).json({ error: 'Prayer point not found' }); return; }
    const b = req.body;
    items[idx] = {
      ...items[idx],
      ...(b.title !== undefined ? { title: String(b.title).trim() } : {}),
      ...(b.description !== undefined ? { description: String(b.description).trim() } : {}),
      ...(b.category !== undefined ? { category: PRAYER_CATEGORIES.includes(b.category) ? b.category : 'Other' } : {}),
      ...(b.startDate !== undefined ? { startDate: String(b.startDate).slice(0, 10) } : {}),
      ...(b.expiryDate !== undefined ? { expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : undefined } : {}),
      ...(b.priority !== undefined ? { priority: Number(b.priority) || 1 } : {}),
      ...(b.status !== undefined ? { status: b.status === 'ANSWERED' ? 'ANSWERED' : 'ACTIVE' } : {}),
      ...(b.isPublished !== undefined ? { isPublished: Boolean(b.isPublished) } : {}),
      ...(b.isArchived !== undefined ? { isArchived: Boolean(b.isArchived) } : {}),
    };
    await savePrayerPoints(items);
    await logActivity({ userId: req.user?.userId, action: 'UPDATE_PRAYER_POINT', entity: 'PrayerPoint', details: items[idx].title, ipAddress: req.ip });
    res.json(items[idx]);
  } catch (err) {
    console.error('update prayer-point error:', err);
    res.status(500).json({ error: 'Failed to update prayer point' });
  }
});

router.delete('/prayer-points/:id', requireAuth, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const items = await readPrayerPoints();
    const next = items.filter((p) => p.id !== req.params.id);
    await savePrayerPoints(next);
    await logActivity({ userId: req.user?.userId, action: 'DELETE_PRAYER_POINT', entity: 'PrayerPoint', details: String(req.params.id), ipAddress: req.ip });
    res.json({ message: 'Prayer point deleted' });
  } catch (err) {
    console.error('delete prayer-point error:', err);
    res.status(500).json({ error: 'Failed to delete prayer point' });
  }
});

// Public visitor prayer request submission (rate-limited, requires consent, never auto-published)
router.post('/prayer-requests/public', prayerSubmitLimiter, async (req: Request, res: Response) => {
  try {
    const { requester, contactInfo, requestText, category = 'Other', isPrivate = true, consent } = req.body;
    if (consent !== true) {
      res.status(400).json({ error: 'Explicit consent is required before submitting.' });
      return;
    }
    if (!requestText?.trim()) {
      res.status(400).json({ error: 'Prayer request text is required.' });
      return;
    }
    const item = await prisma.prayerRequest.create({
      data: {
        requester: requester?.trim() || 'Anonymous',
        requestText: `[${category}] ${String(requestText).trim()}${contactInfo?.trim() ? ` (Contact: ${String(contactInfo).trim()})` : ''}`,
        isPrivate: Boolean(isPrivate),
        status: 'PENDING',
      },
      select: { id: true, status: true, isPrivate: true, createdAt: true },
    });
    res.status(201).json(item);
  } catch (err) {
    console.error('public prayer request error:', err);
    res.status(500).json({ error: 'Failed to submit prayer request' });
  }
});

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

router.put(
  '/announcements/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid announcement ID' });
        return;
      }
      const { title, content, category, targetAudience, isUrgent } = req.body;
      const updated = await prisma.announcement.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(content !== undefined ? { content } : {}),
          ...(category !== undefined ? { category } : {}),
          ...(targetAudience !== undefined ? { targetAudience } : {}),
          ...(isUrgent !== undefined ? { isUrgent: Boolean(isUrgent) } : {}),
        },
      });
      res.json(updated);
    } catch (err) {
      console.error('update announcement error:', err);
      res.status(500).json({ error: 'Failed to update announcement' });
    }
  }
);

router.delete(
  '/announcements/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid announcement ID' });
        return;
      }
      await prisma.announcement.delete({ where: { id } });
      res.json({ ok: true });
    } catch (err) {
      console.error('delete announcement error:', err);
      res.status(500).json({ error: 'Failed to delete announcement' });
    }
  }
);

// Prayer Requests
router.get('/prayer-requests', requireAuth, async (req: Request, res: Response) => {
  try {
    const isStaff = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'].includes(req.user!.role);
    const requests = await prisma.prayerRequest.findMany({
      where: isStaff ? {} : { userId: req.user!.userId },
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

// Public: approved, explicitly public prayer requests (never exposes private requests or contact info)
router.get('/prayer-requests/public', async (_req: Request, res: Response) => {
  try {
    const items = await prisma.prayerRequest.findMany({
      where: { isPrivate: false, status: { in: [PrayerStatus.PRAYING, PrayerStatus.ANSWERED] } },
      select: { id: true, requester: true, requestText: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(items);
  } catch (err) {
    console.error('get public prayer requests error:', err);
    res.status(500).json({ error: 'Failed to fetch public prayer requests' });
  }
});

router.put(
  '/prayer-requests/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid prayer request ID' });
        return;
      }
      const { status, assignedTo } = req.body as { status?: PrayerStatus; assignedTo?: string };
      const allowed: PrayerStatus[] = [PrayerStatus.PENDING, PrayerStatus.PRAYING, PrayerStatus.ANSWERED, PrayerStatus.ARCHIVED];
      if (status !== undefined && !allowed.includes(status)) {
        res.status(400).json({ error: 'Invalid prayer request status' });
        return;
      }
      const existing = await prisma.prayerRequest.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Prayer request not found' });
        return;
      }
      const updated = await prisma.prayerRequest.update({
        where: { id },
        data: { status, assignedTo },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'UPDATE_PRAYER_REQUEST',
        entity: 'PrayerRequest',
        entityId: String(updated.id),
        details: `Updated status=${status ?? updated.status}, assignedTo=${assignedTo ?? updated.assignedTo ?? ''}`,
        ipAddress: req.ip,
      });
      res.json(updated);
    } catch (err) {
      console.error('update prayer request error:', err);
      res.status(500).json({ error: 'Failed to update prayer request' });
    }
  }
);

router.delete(
  '/prayer-requests/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid prayer request ID' });
        return;
      }
      await prisma.prayerRequest.delete({ where: { id } });
      await logActivity({
        userId: req.user?.userId,
        action: 'DELETE_PRAYER_REQUEST',
        entity: 'PrayerRequest',
        entityId: String(id),
        ipAddress: req.ip,
      });
      res.json({ message: 'Prayer request deleted' });
    } catch (err) {
      console.error('delete prayer request error:', err);
      res.status(500).json({ error: 'Failed to delete prayer request' });
    }
  }
);

export default router;
