import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { logActivity } from '../utils/audit';

const router = Router();

// Admin Dashboard Statistics
router.get(
  '/dashboard/stats',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const now = new Date();
      const month = now.getMonth() + 1;
      const day = now.getDate();
      const churchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const churchFilter = churchId != null ? { churchId } : {};

      const results = await Promise.allSettled([
        prisma.member.count({ where: churchFilter }),
        prisma.member.count({ where: { status: 'ACTIVE', ...churchFilter } }),
        prisma.family.count({ where: churchFilter }),
        prisma.member.count({ where: { gender: 'MALE', ...churchFilter } }),
        prisma.member.count({ where: { gender: 'FEMALE', ...churchFilter } }),
        prisma.birthday.count({ where: { birthMonth: month, birthDay: day } }),
        prisma.festival.count({ where: { isPublished: true } }),
        prisma.song.count(),
        prisma.announcement.count({
          where: {
            ...churchFilter,
            targetAudience: 'ALL',
            NOT: { category: { startsWith: 'MINISTRY' } },
          },
        }),
        prisma.prayerRequest.count({
          where: {
            status: 'PENDING',
            ...churchFilter,
          },
        }),
      ]);

      const val = (i: number) => (results[i].status === 'fulfilled' ? results[i].value : 0);
      const totalMembers = val(0);
      const activeMembers = val(1);
      const totalFamilies = val(2);
      const maleMembers = val(3);
      const femaleMembers = val(4);
      const todayBirthdays = val(5);
      const upcomingFestivals = val(6);
      const totalSongs = val(7);
      const totalAnnouncements = val(8);
      const pendingPrayers = val(9);

      res.json({
        totalMembers,
        activeMembers,
        totalFamilies,
        maleMembers,
        femaleMembers,
        todayBirthdays,
        upcomingFestivals,
        totalSongs,
        totalAnnouncements,
        pendingPrayers,
      });
    } catch (err) {
      console.error('dashboard stats error:', err);
      res.status(500).json({ error: 'Failed to load dashboard statistics' });
    }
  }
);

// Attendance
router.get(
  '/attendance',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const records = await prisma.attendance.findMany({
        where: authChurchId !== undefined ? { churchId: authChurchId } : undefined,
        include: { member: { select: { id: true, fullName: true, memberCode: true } } },
        orderBy: { serviceDate: 'desc' },
        take: 100,
      });
      res.json(records);
    } catch (err) {
      console.error('get attendance error:', err);
      res.status(500).json({ error: 'Failed to fetch attendance' });
    }
  }
);

router.post(
  '/attendance',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { memberId, serviceDate, serviceType, ministry, present, checkInMode } = req.body;
      const targetMember = await prisma.member.findUnique({ where: { id: Number(memberId) } });
      if (!targetMember) {
        res.status(404).json({ error: 'Member not found' });
        return;
      }
      if (authChurchId !== undefined) {
        const mc = targetMember.userId
          ? await prisma.memberChurch.findUnique({
              where: { userId_churchId: { userId: targetMember.userId, churchId: authChurchId } },
            })
          : null;
        const belongsToChurch =
          (mc && mc.isActive && mc.approvalStatus === 'APPROVED') ||
          targetMember.churchId === authChurchId;
        if (!belongsToChurch) {
          res.status(403).json({ error: 'Member does not belong to this church.' });
          return;
        }
      }
      const record = await prisma.attendance.create({
        data: {
          churchId: authChurchId ?? null,
          memberId: Number(memberId),
          serviceDate: new Date(serviceDate),
          serviceType,
          ministry,
          present: present !== undefined ? Boolean(present) : true,
          checkInMode: checkInMode || 'ADMIN',
        },
      });
      res.status(201).json(record);
    } catch (err) {
      console.error('create attendance error:', err);
      res.status(500).json({ error: 'Failed to record attendance' });
    }
  }
);

// Donations (admins see church donations; members see their own donations)
router.get(
  '/donations',
  requireAuth,
  enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const isMember = req.user?.role === 'CHURCH_MEMBER';
      const donations = await prisma.donation.findMany({
        where: {
          ...(authChurchId !== undefined ? { churchId: authChurchId } : {}),
          ...(isMember ? { member: { userId: req.user!.userId } } : {}),
        },
        include: { member: { select: { id: true, fullName: true, memberCode: true } } },
        orderBy: { donationDate: 'desc' },
      });
      res.json(donations);
    } catch (err) {
      console.error('get donations error:', err);
      res.status(500).json({ error: 'Failed to fetch donations' });
    }
  }
);

router.post(
  '/donations',
  requireAuth,
  enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const isMember = req.user?.role === 'CHURCH_MEMBER';
      let { memberId, donorName, amount, purpose, category, paymentMethod, donationDate, notes } = req.body;
      purpose = purpose || category || 'General Offering';
      if (isMember) {
        const selfMember = await prisma.member.findFirst({ where: { userId: req.user!.userId } });
        memberId = selfMember?.id ?? null;
        donorName = selfMember?.fullName || donorName || 'Church Member';
      }
      if (memberId && authChurchId !== undefined) {
        const targetMember = await prisma.member.findUnique({ where: { id: Number(memberId) } });
        if (!targetMember) {
          res.status(404).json({ error: 'Member not found' });
          return;
        }
        const mc = targetMember.userId
          ? await prisma.memberChurch.findUnique({
              where: { userId_churchId: { userId: targetMember.userId, churchId: authChurchId } },
            })
          : null;
        const belongsToChurch =
          (mc && mc.isActive && mc.approvalStatus === 'APPROVED') ||
          targetMember.churchId === authChurchId;
        if (!belongsToChurch) {
          res.status(403).json({ error: 'Member does not belong to this church.' });
          return;
        }
      }
      const receiptNumber = `RCPT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
      const donation = await prisma.donation.create({
        data: {
          churchId: authChurchId ?? null,
          receiptNumber,
          memberId: memberId ? Number(memberId) : null,
          donorName,
          amount,
          purpose,
          paymentMethod,
          donationDate: new Date(donationDate),
          notes,
        },
      });

      await logActivity({
        userId: req.user!.userId,
        action: 'CREATE_DONATION',
        entity: 'Donation',
        entityId: donation.id,
      });

      res.status(201).json(donation);
    } catch (err) {
      console.error('create donation error:', err);
      res.status(500).json({ error: 'Failed to record donation' });
    }
  }
);

export default router;
