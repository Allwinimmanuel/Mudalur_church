import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';

const router = Router();
const ANALYTICS_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getChurchId(req: Request): number {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
}

router.get('/overview', requireAuth, enforceTenantScope, requireRole(...ANALYTICS_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const now = new Date();
    const in30d = new Date(now.getTime() + 30 * 86400000);

    const [
      totalMembers,
      pendingMemberships,
      totalFamilies,
      totalEvents,
      upcomingEvents,
      offeringsAgg,
      expensesAgg,
      volunteerDepts,
      baptisms,
      confirmations,
      marriages,
      funerals,
      totalDocuments,
      expiringDocuments,
    ] = await Promise.all([
      prisma.memberChurch.count({ where: { churchId, approvalStatus: 'APPROVED', isActive: true } }),
      prisma.memberChurch.count({ where: { churchId, approvalStatus: 'PENDING' } }),
      prisma.family.count({ where: { churchId } }),
      prisma.event.count({ where: { churchId } }),
      prisma.event.count({ where: { churchId, startDate: { gte: now }, status: { not: 'CANCELLED' } } }),
      prisma.offering.aggregate({ where: { churchId }, _sum: { amount: true } }),
      prisma.expense.aggregate({ where: { churchId }, _sum: { amount: true } }),
      prisma.volunteerDepartment.count({ where: { churchId } }),
      prisma.baptismRecord.count({ where: { churchId, isArchived: false } }),
      prisma.confirmationRecord.count({ where: { churchId, isArchived: false } }),
      prisma.marriageRecord.count({ where: { churchId, isArchived: false } }),
      prisma.funeralRecord.count({ where: { churchId, isArchived: false } }),
      prisma.churchDocument.count({ where: { churchId, isArchived: false } }),
      prisma.churchDocument.count({ where: { churchId, isArchived: false, expiryDate: { gte: now, lte: in30d } } }),
    ]);

    const totalOfferings = Number(offeringsAgg._sum.amount || 0);
    const totalExpenses = Number(expensesAgg._sum.amount || 0);

    res.json({
      churchId,
      membership: { totalMembers, pendingMemberships, totalFamilies },
      events: { totalEvents, upcomingEvents },
      finance: { totalOfferings, totalExpenses, netBalance: totalOfferings - totalExpenses },
      volunteers: { departments: volunteerDepts },
      sacramental: { baptisms, confirmations, marriages, funerals },
      documents: { totalDocuments, expiringDocuments },
    });
  } catch (err) {
    console.error('analytics overview error:', err);
    res.status(500).json({ error: 'Failed to load analytics overview' });
  }
});

router.get('/export.csv', requireAuth, enforceTenantScope, requireRole(...ANALYTICS_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const [members, events, docs] = await Promise.all([
      prisma.memberChurch.count({ where: { churchId, approvalStatus: 'APPROVED', isActive: true } }),
      prisma.event.count({ where: { churchId } }),
      prisma.churchDocument.count({ where: { churchId, isArchived: false } }),
    ]);
    const csv = ['Metric,Value', `Approved Members,${members}`, `Total Events,${events}`, `Active Documents,${docs}`].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="church-${churchId}-analytics.csv"`);
    res.send(csv);
  } catch (err) {
    console.error('analytics export error:', err);
    res.status(500).json({ error: 'Failed to export analytics' });
  }
});

export default router;
