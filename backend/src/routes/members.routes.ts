import { Router, Request, Response } from 'express';
import * as XLSX from 'xlsx';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { logActivity } from '../utils/audit';

const router = Router();

// Admin: list & search members
router.get(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { search, status, village, familyId } = req.query as Record<string, string>;
      const where: Record<string, unknown> = {};
      if (status) where.status = status;
      if (village) where.village = village;
      if (familyId) where.familyId = Number(familyId);
      if (search) {
        where.OR = [
          { fullName: { contains: search } },
          { memberCode: { contains: search } },
          { phone: { contains: search } },
        ];
      }

      const members = await prisma.member.findMany({
        where,
        include: { family: true, ministry: true },
        orderBy: { fullName: 'asc' },
      });
      res.json(members);
    } catch (err) {
      console.error('get members error:', err);
      res.status(500).json({ error: 'Failed to fetch members' });
    }
  }
);

// Admin: export members to Excel
router.get(
  '/export/excel',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const members = await prisma.member.findMany({
        include: { family: true, ministry: true },
        orderBy: { memberCode: 'asc' },
      });

      const rows = members.map((m) => ({
        'Member ID': m.memberCode,
        'Full Name': m.fullName,
        Gender: m.gender ?? '',
        'Date of Birth': m.dateOfBirth ? m.dateOfBirth.toISOString().split('T')[0] : '',
        Phone: m.phone,
        Email: m.email ?? '',
        Family: m.family?.familyName ?? '',
        Relationship: m.relationship ?? '',
        Village: m.village ?? '',
        Ministry: m.ministry?.name ?? '',
        Status: m.status,
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Members');
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Disposition', 'attachment; filename="csi_mudalur_members.xlsx"');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);
    } catch (err) {
      console.error('export members error:', err);
      res.status(500).json({ error: 'Failed to export members' });
    }
  }
);

// Member/Admin: get single member (members can only view their own profile)
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        family: { include: { members: true } },
        ministry: true,
      },
    });

    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const isAdmin = req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'CHURCH_ADMIN';
    if (!isAdmin && member.userId !== req.user!.userId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    res.json(member);
  } catch (err) {
    console.error('get member error:', err);
    res.status(500).json({ error: 'Failed to fetch member' });
  }
});

// Admin: create member (auto-syncs Birthday & Anniversary records)
router.post(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const memberCode =
        data.memberCode || `CSIM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const dob = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
      const anniv = data.weddingAnniversary ? new Date(data.weddingAnniversary) : null;

      const member = await prisma.member.create({
        data: {
          memberCode,
          fullName: data.fullName,
          profilePhoto: data.profilePhoto,
          gender: data.gender || null,
          dateOfBirth: dob,
          phone: data.phone,
          email: data.email,
          fatherName: data.fatherName,
          motherName: data.motherName,
          spouseName: data.spouseName,
          weddingAnniversary: anniv,
          familyId: data.familyId ? Number(data.familyId) : null,
          relationship: data.relationship,
          address: data.address,
          village: data.village,
          occupation: data.occupation,
          baptismDate: data.baptismDate ? new Date(data.baptismDate) : null,
          confirmationDate: data.confirmationDate ? new Date(data.confirmationDate) : null,
          ministryId: data.ministryId ? Number(data.ministryId) : null,
          status: data.status || 'ACTIVE',
          showBirthdayPublic: data.showBirthdayPublic ?? true,
        },
      });

      if (dob) {
        await prisma.birthday.create({
          data: {
            memberId: member.id,
            birthDate: dob,
            birthMonth: dob.getUTCMonth() + 1,
            birthDay: dob.getUTCDate(),
            isVisible: member.showBirthdayPublic,
          },
        });
      }

      if (anniv) {
        await prisma.anniversary.create({
          data: {
            memberId: member.id,
            anniversaryDate: anniv,
            annivMonth: anniv.getUTCMonth() + 1,
            annivDay: anniv.getUTCDate(),
            spouseName: member.spouseName,
            isVisible: member.showBirthdayPublic,
          },
        });
      }

      await logActivity({
        userId: req.user!.userId,
        action: 'CREATE_MEMBER',
        entity: 'Member',
        entityId: member.id,
      });

      res.status(201).json(member);
    } catch (err) {
      console.error('create member error:', err);
      res.status(500).json({ error: 'Failed to create member' });
    }
  }
);

router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.member.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const isAdmin = req.user!.role === 'SUPER_ADMIN' || req.user!.role === 'CHURCH_ADMIN';
    if (!isAdmin && existing.userId !== req.user!.userId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const body = req.body;
    const updateData = isAdmin
      ? {
          fullName: body.fullName,
          gender: body.gender,
          phone: body.phone,
          email: body.email,
          address: body.address,
          village: body.village,
          occupation: body.occupation,
          status: body.status,
          showBirthdayPublic: body.showBirthdayPublic,
        }
      : {
          email: body.email,
          address: body.address,
          occupation: body.occupation,
          showBirthdayPublic: body.showBirthdayPublic,
        };

    const updated = await prisma.member.update({
      where: { id },
      data: updateData,
    });

    res.json(updated);
  } catch (err) {
    console.error('update member error:', err);
    res.status(500).json({ error: 'Failed to update member' });
  }
});

router.delete(
  '/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      await prisma.member.update({
        where: { id },
        data: { status: 'INACTIVE' },
      });
      res.json({ message: 'Member archived' });
    } catch (err) {
      console.error('archive member error:', err);
      res.status(500).json({ error: 'Failed to archive member' });
    }
  }
);

export default router;
