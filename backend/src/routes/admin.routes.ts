import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { logActivity } from '../utils/audit';

const router = Router();

// Admin Dashboard Statistics
router.get(
  '/dashboard/stats',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const now = new Date();
      const month = now.getMonth() + 1;
      const day = now.getDate();

      const [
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
      ] = await Promise.all([
        prisma.member.count(),
        prisma.member.count({ where: { status: 'ACTIVE' } }),
        prisma.family.count(),
        prisma.member.count({ where: { gender: 'MALE' } }),
        prisma.member.count({ where: { gender: 'FEMALE' } }),
        prisma.birthday.count({ where: { birthMonth: month, birthDay: day } }),
        prisma.festival.count({ where: { status: 'UPCOMING' } }),
        prisma.song.count(),
        prisma.announcement.count(),
        prisma.prayerRequest.count({ where: { status: 'PENDING' } }),
      ]);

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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const records = await prisma.attendance.findMany({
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { memberId, serviceDate, serviceType, ministry, present, checkInMode } = req.body;
      const record = await prisma.attendance.create({
        data: {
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

// Donations (strictly restricted to authorized administrators)
router.get(
  '/donations',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const donations = await prisma.donation.findMany({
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { memberId, donorName, amount, purpose, paymentMethod, donationDate, notes } = req.body;
      const receiptNumber = `RCPT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
      const donation = await prisma.donation.create({
        data: {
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
