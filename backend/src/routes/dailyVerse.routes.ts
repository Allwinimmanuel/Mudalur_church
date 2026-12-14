import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import {
  getActiveVersePeriodDate,
  runDailyVerseDelivery,
  selectOrGetDailyVerse,
} from '../jobs/dailyVerseScheduler';

const router = Router();

router.get('/daily-verse/today', async (_req: Request, res: Response) => {
  try {
    const dateKey = getActiveVersePeriodDate();
    const today = await selectOrGetDailyVerse(dateKey);
    const history = await prisma.dailyVerse.findMany({
      orderBy: { verseDate: 'desc' },
      take: 30,
    });
    res.json({ today, history });
  } catch (err) {
    console.error('daily-verse/today error:', err);
    res.status(500).json({ error: 'Failed to load daily verse.' });
  }
});

router.get(
  '/daily-verse/admin',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (!authChurchId) {
        res.status(400).json({ error: 'Authorized church context is required.' });
        return;
      }
      const dateKey = getActiveVersePeriodDate();
      const today = await selectOrGetDailyVerse(dateKey);
      const memberUsers = await prisma.user.findMany({
        where: { role: { name: 'CHURCH_MEMBER' } },
        select: { id: true },
      });
      const memberUserIds = memberUsers.map((u) => u.id);
      const [deliveries, eligibleMembers, history] = await Promise.all([
        prisma.dailyVerseDelivery.findMany({
          where: { churchId: authChurchId, verseDate: dateKey, userId: { in: memberUserIds } },
          select: { status: true },
        }),
        prisma.memberChurch.count({
          where: { churchId: authChurchId, approvalStatus: 'APPROVED', isActive: true, userId: { in: memberUserIds } },
        }),
        prisma.dailyVerse.findMany({
          orderBy: { verseDate: 'desc' },
          take: 14,
        }),
      ]);

      const stats = {
        eligibleMembers,
        assigned: deliveries.length,
        unassigned: Math.max(0, eligibleMembers - deliveries.length),
        total: deliveries.length,
        delivered: deliveries.filter((d) => d.status === 'DELIVERED').length,
        failed: deliveries.filter((d) => d.status === 'FAILED').length,
        pending: deliveries.filter((d) => d.status === 'PENDING').length,
      };

      res.json({
        today,
        scheduledTime: '05:00 AM IST (Asia/Kolkata)',
        notificationPreview: {
          title: 'இன்றைய வசனம்',
          body: `${today.reference} — "${today.verseText.slice(0, 120)}"`,
        },
        stats,
        history,
      });
    } catch (err) {
      console.error('daily-verse/admin error:', err);
      res.status(500).json({ error: 'Failed to load daily verse admin summary.' });
    }
  }
);

// Secured external cron endpoint (e.g. 05:00 AM IST = 23:30 UTC)
router.post('/daily-verse/cron', async (req: Request, res: Response) => {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  const headerSecret =
    req.header('x-cron-secret') ||
    req.header('authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (!configuredSecret || headerSecret !== configuredSecret) {
    res.status(401).json({ error: 'Unauthorized cron trigger.' });
    return;
  }
  try {
    const verseDate = getActiveVersePeriodDate();
    const result = await runDailyVerseDelivery(verseDate);
    res.json({ verseDate, ...result });
  } catch (err) {
    console.error('daily-verse/cron error:', err);
    res.status(500).json({ error: 'Failed to run daily verse delivery.' });
  }
});

export default router;
