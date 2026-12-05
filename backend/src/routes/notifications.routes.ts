import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { processUpcomingEventReminders, processCelebrationReminders } from '../lib/notificationService';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';

const router = Router();
const MANAGE_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getChurchId(req: Request): number {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
}

function getUser(req: Request): { id: number; role: string } {
  const u = (req as Request & { user?: { id?: number; userId?: number; role?: string } }).user;
  return { id: u?.id || u?.userId || 1, role: String(u?.role || '') };
}

router.get('/', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const category = String(req.query.category || '').trim();

    const where: any = { churchId, userId, status: { not: 'CANCELLED' } };
    if (category && category !== 'ALL') where.category = category;

    const [total, unreadCount, notifications] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { churchId, userId, isRead: false, status: 'SENT' } }),
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({ notifications, total, unreadCount, page, limit });
  } catch (err) {
    console.error('list notifications error:', err);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

router.patch('/:id/read', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const id = Number(req.params.id);
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    if (existing.churchId !== churchId || existing.userId !== userId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
    res.json(updated);
  } catch (err) {
    console.error('mark notification read error:', err);
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

router.get('/preferences', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const preferences = await prisma.notificationPreference.findMany({
      where: { churchId, userId },
    });
    res.json({ preferences });
  } catch (err) {
    console.error('get notification preferences error:', err);
    res.status(500).json({ error: 'Failed to load preferences' });
  }
});

router.put('/preferences', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const category = String(req.body?.category || '').trim();
    const enabled = Boolean(req.body?.enabled);
    if (!category) {
      res.status(400).json({ error: 'category is required' });
      return;
    }
    const pref = await prisma.notificationPreference.upsert({
      where: { userId_churchId_category: { userId, churchId, category } },
      update: { enabled },
      create: { userId, churchId, category, enabled },
    });
    res.json(pref);
  } catch (err) {
    console.error('update notification preferences error:', err);
    res.status(500).json({ error: 'Failed to update preferences' });
  }
});

router.post('/', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const targetUserId = Number(req.body?.userId);
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const category = String(req.body?.category || 'GENERAL').trim();

    if (!Number.isInteger(targetUserId) || targetUserId <= 0 || !title || !message) {
      res.status(400).json({ error: 'userId, title, and message are required.' });
      return;
    }

    const membership = await prisma.memberChurch.findFirst({
      where: { userId: targetUserId, churchId, approvalStatus: 'APPROVED', isActive: true },
    });
    if (!membership) {
      res.status(403).json({ error: 'Target user is not an approved member of this church.' });
      return;
    }

    const pref = await prisma.notificationPreference.findUnique({
      where: { userId_churchId_category: { userId: targetUserId, churchId, category } },
    });
    if (pref && !pref.enabled) {
      res.status(200).json({ skipped: true, reason: 'Disabled by user preference' });
      return;
    }

    const notif = await prisma.notification.create({
      data: { churchId, userId: targetUserId, title, message, category },
    });
    res.status(201).json(notif);
  } catch (err) {
    console.error('create notification error:', err);
    res.status(500).json({ error: 'Failed to create notification' });
  }
});

router.delete('/device-token', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const token = String(req.body?.token || req.query?.token || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Device token is required.' });
      return;
    }
    const result = await prisma.deviceToken.updateMany({
      where: { userId, churchId, token },
      data: { isActive: false },
    });
    res.json({ deactivated: true, count: result.count });
  } catch (err) {
    console.error('deactivate device token error:', err);
    res.status(500).json({ error: 'Failed to deactivate device token' });
  }
});

router.delete('/:id', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId, role } = getUser(req);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid notification ID' });
      return;
    }
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    const isAdmin = role === 'SUPER_ADMIN' || role === 'CHURCH_ADMIN';
    if (existing.churchId !== churchId || (existing.userId !== userId && !isAdmin)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    await prisma.notification.delete({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    console.error('delete notification error:', err);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

// ==================== F5.10.2 ADMIN-TO-MEMBER BROADCAST & SCHEDULING ====================

router.get('/admin/all', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim();

    const where: any = { churchId };
    if (status && status !== 'ALL') where.status = status;
    if (category && category !== 'ALL') where.category = category;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { message: { contains: search } },
      ];
    }

    const [notifications, total, sent, scheduled, cancelled] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 }),
      prisma.notification.count({ where: { churchId } }),
      prisma.notification.count({ where: { churchId, status: 'SENT' } }),
      prisma.notification.count({ where: { churchId, status: 'SCHEDULED' } }),
      prisma.notification.count({ where: { churchId, status: 'CANCELLED' } }),
    ]);

    res.json({ notifications, summary: { total, sent, scheduled, cancelled } });
  } catch (err) {
    console.error('admin list notifications error:', err);
    res.status(500).json({ error: 'Failed to load admin notifications' });
  }
});

router.post('/broadcast', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const category = String(req.body?.category || 'GENERAL').trim();
    const targetType = String(req.body?.targetType || 'ALL_APPROVED').trim();
    const rawScheduledFor = req.body?.scheduledFor;

    if (!title || !message) {
      res.status(400).json({ error: 'title and message are required.' });
      return;
    }

    let scheduledDate: Date | null = null;
    if (rawScheduledFor) {
      scheduledDate = new Date(rawScheduledFor);
      if (Number.isNaN(scheduledDate.getTime())) {
        res.status(400).json({ error: 'Invalid scheduledFor date.' });
        return;
      }
      if (scheduledDate <= new Date()) {
        res.status(400).json({ error: 'scheduledFor must be in the future.' });
        return;
      }
    }

    const approvedMemberships = await prisma.memberChurch.findMany({
      where: { churchId, approvalStatus: 'APPROVED', isActive: true },
      select: { userId: true },
    });
    const approvedSet = new Set(approvedMemberships.map((m) => m.userId));

    let recipientIds: number[] = [];
    if (targetType === 'SELECTED') {
      const requested = Array.isArray(req.body?.recipientIds) ? req.body.recipientIds.map(Number) : [];
      recipientIds = Array.from(new Set(requested.filter((id: number) => approvedSet.has(id))));
      if (recipientIds.length === 0) {
        res.status(400).json({ error: 'No valid approved recipients selected for this church.' });
        return;
      }
    } else {
      recipientIds = Array.from(approvedSet);
    }

    if (recipientIds.length === 0) {
      res.status(200).json({ createdCount: 0, notifications: [] });
      return;
    }

    const status = scheduledDate ? 'SCHEDULED' : 'SENT';
    const created: any[] = [];
    for (const uid of recipientIds) {
      const pref = await prisma.notificationPreference.findUnique({
        where: { userId_churchId_category: { userId: uid, churchId, category } },
      });
      if (pref && !pref.enabled) continue;
      const n = await prisma.notification.create({
        data: {
          churchId,
          userId: uid,
          title,
          message,
          category,
          status,
          scheduledFor: scheduledDate,
        },
      });
      created.push(n);
    }

    res.status(201).json({ createdCount: created.length, status, notifications: created });
  } catch (err) {
    console.error('broadcast notification error:', err);
    res.status(500).json({ error: 'Failed to broadcast notification' });
  }
});

router.patch('/:id/cancel', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }
    if (existing.churchId !== churchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }
    if (existing.status !== 'SCHEDULED') {
      res.status(400).json({ error: 'Only scheduled notifications can be cancelled.' });
      return;
    }
    const updated = await prisma.notification.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
    res.json(updated);
  } catch (err) {
    console.error('cancel notification error:', err);
    res.status(500).json({ error: 'Failed to cancel notification' });
  }
});

router.post('/process-reminders', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (_req: Request, res: Response) => {
  try {
    const sent = await processUpcomingEventReminders();
    res.json({ processed: true, sent });
  } catch (err) {
    console.error('process reminders error:', err);
    res.status(500).json({ error: 'Failed to process reminders' });
  }
});

router.post('/process-celebrations', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const baseDate = req.body?.date ? new Date(req.body.date) : new Date();
    if (Number.isNaN(baseDate.getTime())) {
      res.status(400).json({ error: 'Invalid date.' });
      return;
    }
    const includeAdvance1d = req.body?.includeAdvance1d !== false;
    const result = await processCelebrationReminders(baseDate, includeAdvance1d, churchId);
    res.json({ processed: true, ...result });
  } catch (err) {
    console.error('process celebrations error:', err);
    res.status(500).json({ error: 'Failed to process celebration reminders' });
  }
});

router.post('/device-token', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { id: userId } = getUser(req);
    const token = String(req.body?.token || '').trim();
    const platform = String(req.body?.platform || 'android').trim();
    if (!token) {
      res.status(400).json({ error: 'Device token is required.' });
      return;
    }
    const saved = await prisma.deviceToken.upsert({
      where: { userId_churchId_token: { userId, churchId, token } },
      update: { isActive: true, platform },
      create: { userId, churchId, token, platform, isActive: true },
    });
    res.status(201).json(saved);
  } catch (err) {
    console.error('register device token error:', err);
    res.status(500).json({ error: 'Failed to register device token' });
  }
});

// Server-side scheduler for due scheduled notifications
setInterval(async () => {
  try {
    await prisma.notification.updateMany({
      where: { status: 'SCHEDULED', scheduledFor: { lte: new Date() } },
      data: { status: 'SENT' },
    });
  } catch {
    // Ignore transient scheduler errors
  }
}, 30000).unref();

export default router;
