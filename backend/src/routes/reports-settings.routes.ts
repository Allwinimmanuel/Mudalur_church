import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';

const router = Router();
const ADMIN_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getAuthChurchId(req: Request): number | undefined {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
}

// 1. Member Reports
router.get('/reports/members', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const { search, status, membershipType } = req.query as Record<string, string>;

    const members = await prisma.member.findMany({
      where: {
        ...(authChurchId != null ? { churchId: authChurchId } : {}),
        ...(status ? { status: status as any } : {}),
        ...(search ? { fullName: { contains: search } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const total = members.length;
    const active = members.filter((m) => m.status === 'ACTIVE').length;
    const archived = members.filter((m) => m.status !== 'ACTIVE').length;
    const male = members.filter((m) => m.gender === 'MALE').length;
    const female = members.filter((m) => m.gender === 'FEMALE').length;

    res.json({
      summary: { total, active, archived, male, female, membershipType: membershipType || 'ALL' },
      members,
    });
  } catch (err) {
    console.error('member reports error:', err);
    res.status(500).json({ error: 'Failed to load member reports' });
  }
});

// 2. Attendance Reports
router.get('/reports/attendance', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    const { startDate, endDate } = req.query as Record<string, string>;

    const records = await prisma.attendance.findMany({
      where: {
        ...(authChurchId != null ? { churchId: authChurchId } : {}),
        ...(startDate || endDate
          ? {
              serviceDate: {
                ...(startDate ? { gte: new Date(startDate) } : {}),
                ...(endDate ? { lte: new Date(endDate) } : {}),
              },
            }
          : {}),
      },
      include: { member: { select: { id: true, fullName: true, memberCode: true } } },
      orderBy: { serviceDate: 'desc' },
    });

    res.json({
      totalRecords: records.length,
      presentCount: records.filter((r) => r.present).length,
      records,
    });
  } catch (err) {
    console.error('attendance reports error:', err);
    res.status(500).json({ error: 'Failed to load attendance reports' });
  }
});

// 3. Church Settings
router.get('/settings', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    if (!authChurchId) {
      res.status(400).json({ error: 'Church context required' });
      return;
    }
    const [church, upiLog] = await Promise.all([
      prisma.church.findUnique({ where: { id: authChurchId } }),
      prisma.activityLog.findFirst({
        where: { action: 'CHURCH_UPI_CONFIG', entity: 'CHURCH', entityId: String(authChurchId) },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    if (!church) {
      res.status(404).json({ error: 'Church not found' });
      return;
    }
    let upiConfig: { upiId?: string; upiQrUrl?: string } = {};
    try {
      if (upiLog?.details) upiConfig = JSON.parse(upiLog.details);
    } catch {}
    res.json({ ...church, upiId: upiConfig.upiId || '', upiQrUrl: upiConfig.upiQrUrl || '' });
  } catch (err) {
    console.error('get church settings error:', err);
    res.status(500).json({ error: 'Failed to load church settings' });
  }
});

router.put('/settings', requireAuth, enforceTenantScope, requireRole(...ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const authChurchId = getAuthChurchId(req);
    if (!authChurchId) {
      res.status(400).json({ error: 'Church context required' });
      return;
    }
    const { name, denomination, city, district, state, address, pastorName, pastorPhone, logoUrl, upiId, upiQrUrl } = req.body;
    const churchData = {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(denomination !== undefined ? { denomination: denomination ? String(denomination).trim() : null } : {}),
      ...(city !== undefined ? { city: String(city).trim() } : {}),
      ...(district !== undefined ? { district: String(district).trim() } : {}),
      ...(state !== undefined ? { state: String(state).trim() } : {}),
      ...(address !== undefined ? { address: address ? String(address).trim() : null } : {}),
      ...(pastorName !== undefined ? { pastorName: pastorName ? String(pastorName).trim() : null } : {}),
      ...(pastorPhone !== undefined ? { pastorPhone: pastorPhone ? String(pastorPhone).trim() : null } : {}),
      ...(logoUrl !== undefined ? { logoUrl: logoUrl ? String(logoUrl).trim() : null } : {}),
    };
    const updated = Object.keys(churchData).length > 0
      ? await prisma.church.update({ where: { id: authChurchId }, data: churchData })
      : await prisma.church.findUnique({ where: { id: authChurchId } });
    if (upiId !== undefined || upiQrUrl !== undefined) {
      const existing = await prisma.activityLog.findFirst({
        where: { action: 'CHURCH_UPI_CONFIG', entity: 'CHURCH', entityId: String(authChurchId) },
        orderBy: { createdAt: 'desc' },
      });
      let current: { upiId?: string; upiQrUrl?: string } = {};
      try {
        if (existing?.details) current = JSON.parse(existing.details);
      } catch {}
      const nextVal = JSON.stringify({
        upiId: upiId !== undefined ? String(upiId).trim() : current.upiId || '',
        upiQrUrl: upiQrUrl !== undefined ? String(upiQrUrl).trim() : current.upiQrUrl || '',
      });
      await prisma.activityLog.create({
        data: {
          userId: req.user?.userId ?? null,
          action: 'CHURCH_UPI_CONFIG',
          entity: 'CHURCH',
          entityId: String(authChurchId),
          details: nextVal,
        },
      });
    }
    res.json(updated);
  } catch (err) {
    console.error('update church settings error:', err);
    res.status(500).json({ error: 'Failed to update church settings' });
  }
});

// 4. Admin Profile
router.get('/profile', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, fullName: true, phone: true, role: true, isActive: true, createdAt: true },
    });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json(user);
  } catch (err) {
    console.error('get admin profile error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

router.put('/profile', requireAuth, async (req: Request, res: Response) => {
  try {
    const { fullName, phone } = req.body;
    const updated = await prisma.user.update({
      where: { id: req.user!.userId },
      data: {
        ...(fullName !== undefined ? { fullName: String(fullName).trim() } : {}),
        ...(phone ? { phone: String(phone).trim() } : {}),
      },
      select: { id: true, fullName: true, phone: true, role: true, isActive: true },
    });
    res.json(updated);
  } catch (err) {
    console.error('update admin profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

export default router;
