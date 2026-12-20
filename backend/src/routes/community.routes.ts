import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { PrayerStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { notifyApprovedChurchMembers } from '../lib/notificationService';
import { requireAuth, requireRole, resolveJwtSecret } from '../middleware/auth';
import { enforceTenantScope, resolvePublicChurchIdFromRequest } from '../middleware/churchAuth';
import { logActivity } from '../utils/audit';
import { sendPushToUser } from '../lib/pushService';

export function parseTargetAudience(targetAudience: string): {
  mode: 'ALL' | 'GROUP' | 'INDIVIDUAL';
  groupId?: number;
  memberIds?: number[];
} {
  const raw = String(targetAudience || 'ALL').trim();
  if (raw.startsWith('GROUP:')) {
    const groupId = Number(raw.slice(6));
    return Number.isInteger(groupId) && groupId > 0 ? { mode: 'GROUP', groupId } : { mode: 'ALL' };
  }
  if (raw.startsWith('INDIVIDUAL:')) {
    const memberIds = raw
      .slice(11)
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    return memberIds.length > 0 ? { mode: 'INDIVIDUAL', memberIds } : { mode: 'ALL' };
  }
  return { mode: 'ALL' };
}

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
    const { category, search, churchId } = req.query as Record<string, string>;
    const churchIdFilter = churchId ? Number(churchId) : undefined;
    const today = new Date().toISOString().slice(0, 10);
    const items = await readPrayerPoints();
    const filtered = items
      .filter((p) => p.isPublished && !p.isArchived && (!p.expiryDate || p.expiryDate >= today))
      .filter((p: any) => !churchIdFilter || Number.isNaN(churchIdFilter) || p.churchId === churchIdFilter)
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
router.get('/prayer-points/admin', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    const items = await readPrayerPoints();
    res.json(authChurchId !== undefined ? items.filter((p: any) => p.churchId === authChurchId) : items);
  } catch (err) {
    console.error('get admin prayer-points error:', err);
    res.status(500).json({ error: 'Failed to load admin prayer points' });
  }
});

router.post('/prayer-points', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const { title, description, category = 'Church', startDate, expiryDate, priority = 1, status = 'ACTIVE', isPublished = false } = req.body;
    if (!title?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    const items = await readPrayerPoints();
    const item: PrayerPointItem & { churchId?: number | null } = {
      id: `pp-${Date.now()}`,
      churchId: authChurchId ?? null,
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
    const churchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (item.isPublished && churchId) {
      await notifyApprovedChurchMembers({
        churchId,
        category: 'GENERAL',
        title: `Prayer Point: ${item.title}`,
        message: `${item.startDate} • ${new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} — ${item.description}`,
        dedupKey: `PRAYER_POINT:${item.id}`,
      });
    }
    res.status(201).json(item);
  } catch (err) {
    console.error('create prayer-point error:', err);
    res.status(500).json({ error: 'Failed to create prayer point' });
  }
});

router.put('/prayer-points/:id', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const items = await readPrayerPoints();
    const idx = items.findIndex((p) => p.id === req.params.id);
    if (idx === -1) { res.status(404).json({ error: 'Prayer point not found' }); return; }
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (authChurchId !== undefined && (items[idx] as any).churchId !== authChurchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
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

router.delete('/prayer-points/:id', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'), async (req: Request, res: Response) => {
  try {
    const items = await readPrayerPoints();
    const target = items.find((p) => p.id === req.params.id);
    if (!target) { res.status(404).json({ error: 'Prayer point not found' }); return; }
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (authChurchId !== undefined && (target as any).churchId !== authChurchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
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
router.get('/birthdays/today', requireAuth, enforceTenantScope, async (_req: Request, res: Response) => {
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

router.get('/birthdays/upcoming', requireAuth, enforceTenantScope, async (_req: Request, res: Response) => {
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

router.get('/anniversaries/upcoming', requireAuth, enforceTenantScope, async (_req: Request, res: Response) => {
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
router.get('/announcements', async (req: Request, res: Response) => {
  try {
    let churchId = await resolvePublicChurchIdFromRequest(req);
    let isAdminRequest = false;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      try {
        const token = req.headers.authorization.slice(7);
        const decoded = jwt.verify(token, resolveJwtSecret(), { algorithms: ['HS256'] }) as { churchId?: number; role?: string };
        if (decoded?.role === 'CHURCH_ADMIN' || decoded?.role === 'SUPER_ADMIN') {
          isAdminRequest = true;
        }
        if (churchId === null && req.headers['x-church-id']) {
      churchId = Number(req.headers['x-church-id']) || null;
    }
    if (churchId === null) {
          if (decoded?.role === 'SUPER_ADMIN' && req.headers['x-church-id']) {
            churchId = Number(req.headers['x-church-id']) || null;
          } else if (decoded?.churchId) {
            churchId = decoded.churchId;
          }
        }
      } catch {
        // ignore invalid token for public fallback
      }
    }
    if (churchId === null && typeof req.query.churchCode === 'string' && req.query.churchCode.trim()) {
      const ch = await prisma.church.findFirst({
        where: { churchCode: req.query.churchCode.trim().toUpperCase(), isActive: true },
        select: { id: true },
      });
      churchId = ch?.id ?? null;
    }
    if (churchId === null && req.headers['x-church-id']) {
      churchId = Number(req.headers['x-church-id']) || null;
    }
    if (churchId === null) {
      res.json([]);
      return;
    }
    const now = new Date();
    const announcements = await prisma.announcement.findMany({
      where: {
        churchId,
        targetAudience: 'ALL',
        NOT: { category: { startsWith: 'MINISTRY' } },
        ...(isAdminRequest ? {} : { publishedAt: { lte: now } }),
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { publishedAt: 'desc' },
      take: 30,
    });
    res.json(announcements);
  } catch (err) {
    console.error('get announcements error:', err);
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

const ANNOUNCEMENT_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'announcements');
if (!fs.existsSync(ANNOUNCEMENT_UPLOADS_DIR)) {
  fs.mkdirSync(ANNOUNCEMENT_UPLOADS_DIR, { recursive: true });
}

const announcementPhotoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ANNOUNCEMENT_UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
      cb(null, `ann-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

router.post(
  '/announcements/photo',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  announcementPhotoUpload.single('photo'),
  (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'No image file uploaded.' });
      return;
    }
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const relativePath = `/uploads/announcements/${req.file.filename}`;
    res.status(201).json({
      url: `${baseUrl}${relativePath}`,
      path: relativePath,
      size: req.file.size,
    });
  }
);

router.post(
  '/announcements',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { title, content, category, targetAudience, isUrgent } = req.body;
      const announcement = await prisma.announcement.create({
        data: {
          churchId: authChurchId ?? null,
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

// Publish announcement & dispatch targeted in-app + push notifications (idempotent)
router.post(
  '/announcements/:id/publish',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (!Number.isInteger(id) || id <= 0 || !authChurchId) {
        res.status(400).json({ error: 'Invalid announcement ID or church context.' });
        return;
      }
      const announcement = await prisma.announcement.findUnique({ where: { id } });
      if (!announcement || announcement.churchId !== authChurchId) {
        res.status(404).json({ error: 'Announcement not found in authorized church.' });
        return;
      }

      const target = parseTargetAudience(announcement.targetAudience);
      const approved = await prisma.memberChurch.findMany({
        where: { churchId: authChurchId, approvalStatus: 'APPROVED', isActive: true },
        select: { userId: true },
      });
      let recipientUserIds = approved.map((m) => m.userId).filter((u): u is number => typeof u === 'number');

      if (target.mode === 'INDIVIDUAL' && target.memberIds) {
        const allowed = new Set(target.memberIds);
        recipientUserIds = recipientUserIds.filter((u) => allowed.has(u));
      } else if (target.mode === 'GROUP' && target.groupId) {
        const groupMemberships = await prisma.volunteerMembership.findMany({
          where: { departmentId: target.groupId, churchId: authChurchId, isActive: true },
          select: { memberId: true },
        });
        const memberRows = await prisma.member.findMany({
          where: { id: { in: groupMemberships.map((g) => g.memberId) } },
          select: { userId: true },
        });
        const groupUsers = new Set(memberRows.map((m) => m.userId).filter((u): u is number => typeof u === 'number'));
        recipientUserIds = recipientUserIds.filter((u) => groupUsers.has(u));
      }

      const existingNotifs = await prisma.notification.findMany({
        where: { announcementId: announcement.id },
        select: { userId: true },
      });
      const alreadyNotified = new Set(existingNotifs.map((n) => n.userId));

      let notified = 0;
      for (const userId of recipientUserIds) {
        if (alreadyNotified.has(userId)) continue;
        await prisma.notification.create({
          data: {
            churchId: authChurchId,
            userId,
            announcementId: announcement.id,
            title: announcement.title,
            message: announcement.content.slice(0, 240),
            channel: 'IN_APP',
            status: 'SENT',
          },
        });
        await sendPushToUser(userId, announcement.title, announcement.content.slice(0, 140), {
          type: 'ANNOUNCEMENT',
          announcementId: String(announcement.id),
        }).catch(() => {});
        notified++;
      }

      res.json({ published: true, announcementId: announcement.id, targetMode: target.mode, notified });
    } catch (err) {
      console.error('publish announcement error:', err);
      res.status(500).json({ error: 'Failed to publish announcement.' });
    }
  }
);

router.put(
  '/announcements/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid announcement ID' });
        return;
      }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.announcement.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found' });
        return;
      }
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid announcement ID' });
        return;
      }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.announcement.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found' });
        return;
      }
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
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
router.get('/prayer-requests', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    const isStaff = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'].includes(req.user!.role);
    const requests = await prisma.prayerRequest.findMany({
      where: {
        ...(isStaff ? {} : { userId: req.user!.userId }),
        ...(authChurchId !== undefined ? { churchId: authChurchId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(requests);
  } catch (err) {
    console.error('get prayer requests error:', err);
    res.status(500).json({ error: 'Failed to fetch prayer requests' });
  }
});

router.post('/prayer-requests', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    const { requester, requestText, isPrivate } = req.body;
    const item = await prisma.prayerRequest.create({
      data: {
        churchId: authChurchId ?? null,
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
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
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid prayer request ID' });
        return;
      }
      const existing = await prisma.prayerRequest.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Prayer request not found' });
        return;
      }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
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

router.post(
  '/announcements',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const churchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
      const b = req.body;
      const title = String(b.title || '').trim();
      const content = String(b.content || b.message || '').trim();
      if (!title || !content) {
        res.status(400).json({ error: 'title and content are required.' });
        return;
      }
      const isUrgent = Boolean(b.isUrgent || b.isImportant);
      const announcement = await prisma.announcement.create({
        data: {
          churchId,
          title,
          content,
          category: String(b.category || 'GENERAL').trim(),
          isUrgent,
        },
      });
      await notifyApprovedChurchMembers({
        churchId,
        category: 'ANNOUNCEMENT',
        title: `${isUrgent ? 'Important Announcement' : 'New Announcement'}: ${title}`,
        message: content,
        announcementId: announcement.id,
        dedupKey: `ANNOUNCEMENT_CREATED:${announcement.id}`,
      });
      res.status(201).json(announcement);
    } catch (err) {
      console.error('create announcement error:', err);
      res.status(500).json({ error: 'Failed to create announcement' });
    }
  }
);

router.put(
  '/announcements/:id',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const churchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
      const id = Number(req.params.id);
      const existing = await prisma.announcement.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found' });
        return;
      }
      if (existing.churchId !== churchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      const b = req.body;
      const updated = await prisma.announcement.update({
        where: { id },
        data: {
          title: b.title !== undefined ? String(b.title).trim() : undefined,
          content: b.content !== undefined || b.message !== undefined ? String(b.content || b.message).trim() : undefined,
          isUrgent: b.isUrgent !== undefined || b.isImportant !== undefined ? Boolean(b.isUrgent ?? b.isImportant) : undefined,
        },
      });
      await notifyApprovedChurchMembers({
        churchId,
        category: 'ANNOUNCEMENT',
        title: `Announcement Updated: ${updated.title}`,
        message: updated.content,
        announcementId: updated.id,
        dedupKey: `ANNOUNCEMENT_UPDATED:${updated.id}:${Date.now()}`,
      });
      res.json(updated);
    } catch (err) {
      console.error('update announcement error:', err);
      res.status(500).json({ error: 'Failed to update announcement' });
    }
  }
);

router.patch(
  '/announcements/:id/withdraw',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const churchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
      const id = Number(req.params.id);
      const existing = await prisma.announcement.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found' });
        return;
      }
      if (existing.churchId !== churchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      const updated = await prisma.announcement.update({
        where: { id },
        data: { expiresAt: new Date() },
      });
      await notifyApprovedChurchMembers({
        churchId,
        category: 'ANNOUNCEMENT',
        title: `Announcement Withdrawn: ${updated.title}`,
        message: `The announcement "${updated.title}" has been withdrawn.`,
        announcementId: updated.id,
        dedupKey: `ANNOUNCEMENT_WITHDRAWN:${updated.id}`,
      });
      res.json(updated);
    } catch (err) {
      console.error('withdraw announcement error:', err);
      res.status(500).json({ error: 'Failed to withdraw announcement' });
    }
  }
);

router.delete(
  '/announcements/:id',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const churchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
      const id = Number(req.params.id);
      const existing = await prisma.announcement.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found' });
        return;
      }
      if (existing.churchId !== churchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      await prisma.announcement.delete({ where: { id } });
      res.json({ deleted: true, id });
    } catch (err) {
      console.error('delete announcement error:', err);
      res.status(500).json({ error: 'Failed to delete announcement' });
    }
  }
);

export default router;
