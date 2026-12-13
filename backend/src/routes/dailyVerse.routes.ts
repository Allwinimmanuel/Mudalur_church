import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { getIstNowParts, selectOrGetDailyVerse } from '../jobs/dailyVerseScheduler';

const router = Router();

router.get('/daily-verse/today', async (_req: Request, res: Response) => {
  try {
    const { dateKey } = getIstNowParts();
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
      const { dateKey } = getIstNowParts();
      const today = await selectOrGetDailyVerse(dateKey);
      const [deliveries, history] = await Promise.all([
        prisma.dailyVerseDelivery.findMany({
          where: { churchId: authChurchId, verseDate: dateKey },
          select: { status: true },
        }),
        prisma.dailyVerse.findMany({
          orderBy: { verseDate: 'desc' },
          take: 14,
        }),
      ]);

      const stats = {
        total: deliveries.length,
        delivered: deliveries.filter((d) => d.status === 'DELIVERED').length,
        failed: deliveries.filter((d) => d.status === 'FAILED').length,
        pending: deliveries.filter((d) => d.status === 'PENDING').length,
      };

      res.json({
        today,
        scheduledTime: '05:00 AM IST (Asia/Kolkata)',
        notificationPreview: {
          title: 'இன்றைய வேதாகம வசனம் 📖',
          body: `"${today.verseText}" – ${today.reference}`,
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

export default router;
