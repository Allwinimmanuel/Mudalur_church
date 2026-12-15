import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import * as XLSX from 'xlsx';
import multer from 'multer';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { logActivity } from '../utils/audit';
import { sendCelebrationEmail } from '../utils/emailOtp';

const router = Router();
const ALLOWED_IMPORT_EXTS = new Set(['.csv', '.xlsx', '.xls']);
const ALLOWED_IMPORT_MIMES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = (file.originalname || '').toLowerCase().slice((file.originalname || '').lastIndexOf('.'));
    if (ALLOWED_IMPORT_EXTS.has(ext) && ALLOWED_IMPORT_MIMES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('Unsupported file format. Only .csv, .xlsx, and .xls files are allowed.'));
  },
});

const handleImportUpload = (req: Request, res: Response, next: (err?: unknown) => void) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'File size exceeds the 10 MB limit.' });
      return;
    }
    const message = err instanceof Error ? err.message : 'Invalid file upload.';
    res.status(400).json({ error: message });
  });
};

// Admin / Pastor / Elder: live database-driven member & family statistics
router.get(
  '/statistics',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const [members, totalFamilies] = await Promise.all([
        prisma.member.findMany({
          where: authChurchId !== undefined ? { churchId: authChurchId } : undefined,
          include: { family: { select: { familyCode: true, familyName: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.family.count({
          where: authChurchId !== undefined ? { churchId: authChurchId } : undefined,
        }),
      ]);

      const now = new Date();
      let activeMembers = 0;
      let inactiveMembers = 0;
      let transferredMembers = 0;
      let deceasedMembers = 0;
      let maleMembers = 0;
      let femaleMembers = 0;
      let childrenCount = 0;
      let youthCount = 0;
      let adultCount = 0;
      let seniorCount = 0;

      for (const m of members) {
        if (m.status === 'ACTIVE') activeMembers++;
        else if (m.status === 'INACTIVE') inactiveMembers++;
        else if (m.status === 'TRANSFERRED') transferredMembers++;
        else if (m.status === 'DECEASED') deceasedMembers++;

        if (m.gender === 'MALE') maleMembers++;
        else if (m.gender === 'FEMALE') femaleMembers++;

        if (m.dateOfBirth) {
          let age = now.getUTCFullYear() - m.dateOfBirth.getUTCFullYear();
          const md = now.getUTCMonth() - m.dateOfBirth.getUTCMonth();
          if (md < 0 || (md === 0 && now.getUTCDate() < m.dateOfBirth.getUTCDate())) age--;
          if (age <= 12) childrenCount++;
          else if (age <= 35) youthCount++;
          else if (age <= 59) adultCount++;
          else seniorCount++;
        }
      }

      res.json({
        totalMembers: members.length,
        activeMembers,
        inactiveMembers,
        transferredMembers,
        deceasedMembers,
        totalFamilies,
        maleMembers,
        femaleMembers,
        childrenCount,
        youthCount,
        adultCount,
        seniorCount,
        recentMembers: members.slice(0, 6),
      });
    } catch (err) {
      console.error('members/statistics error:', err);
      res.status(500).json({ error: 'Failed to load member statistics.' });
    }
  }
);

function hashCardToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

// Public: verify Digital Membership Card QR token (no private DOB/phone/email/address)
router.get('/verify/:token', async (req: Request, res: Response) => {
  try {
    const rawToken = String(req.params.token || '').trim();
    if (!rawToken || rawToken.length < 16) {
      res.status(400).json({ valid: false, reason: 'Invalid verification token.' });
      return;
    }

    const tokenHash = hashCardToken(rawToken);
    const card = await prisma.membershipCard.findUnique({
      where: { tokenHash },
      include: {
        member: { select: { memberCode: true, fullName: true, status: true } },
      },
    });

    if (!card) {
      res.status(404).json({ valid: false, reason: 'Membership card not found.' });
      return;
    }

    if (card.isRevoked) {
      res.json({
        valid: false,
        reason: 'This membership card has been revoked.',
        churchName: 'C.S.I. St. Michael & All Angels Church, Mudalur',
        memberCode: card.member.memberCode,
        fullName: card.member.fullName,
        status: 'REVOKED',
        issuedAt: card.issuedAt,
      });
      return;
    }

    const isActive = card.member.status === 'ACTIVE';
    res.json({
      valid: isActive,
      reason: isActive ? 'Verified active church member.' : `Member status is ${card.member.status}.`,
      churchName: 'C.S.I. St. Michael & All Angels Church, Mudalur',
      memberCode: card.member.memberCode,
      fullName: card.member.fullName,
      status: card.member.status,
      issuedAt: card.issuedAt,
    });
  } catch (err) {
    console.error('verify card error:', err);
    res.status(500).json({ valid: false, reason: 'Verification failed.' });
  }
});

// Admin: list all membership cards
router.get(
  '/cards/all',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const cards = await prisma.membershipCard.findMany({
        include: {
          member: { select: { id: true, memberCode: true, fullName: true, status: true, profilePhoto: true } },
        },
        orderBy: { issuedAt: 'desc' },
      });
      res.json(cards);
    } catch (err) {
      console.error('get cards error:', err);
      res.status(500).json({ error: 'Failed to load membership cards.' });
    }
  }
);

// Admin: generate or reissue a Digital Membership Card
router.post(
  '/:id/card/generate',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const memberId = Number(req.params.id);
      const member = await prisma.member.findUnique({ where: { id: memberId } });
      if (!member) { res.status(404).json({ error: 'Member not found.' }); return; }

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashCardToken(rawToken);

      const card = await prisma.membershipCard.upsert({
        where: { memberId },
        update: { tokenHash, isRevoked: false, revokedAt: null, issuedAt: new Date() },
        create: { memberId, tokenHash, isRevoked: false },
      });

      await logActivity({
        userId: req.user?.userId,
        action: 'GENERATE_MEMBERSHIP_CARD',
        entity: 'MembershipCard',
        entityId: String(card.id),
        details: `Member ${member.memberCode}`,
        ipAddress: req.ip,
      });

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
      res.json({
        card,
        rawToken,
        verifyUrl: `${frontendUrl}/verify-card/${rawToken}`,
      });
    } catch (err) {
      console.error('generate card error:', err);
      res.status(500).json({ error: 'Failed to generate membership card.' });
    }
  }
);

// Admin: revoke a Digital Membership Card
router.patch(
  '/:id/card/revoke',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const memberId = Number(req.params.id);
      const card = await prisma.membershipCard.update({
        where: { memberId },
        data: { isRevoked: true, revokedAt: new Date() },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'REVOKE_MEMBERSHIP_CARD',
        entity: 'MembershipCard',
        entityId: String(card.id),
        ipAddress: req.ip,
      });
      res.json(card);
    } catch (err) {
      console.error('revoke card error:', err);
      res.status(500).json({ error: 'Failed to revoke membership card.' });
    }
  }
);

// Authenticated Member: Digital Membership Card data (no private DOB/phone/email)
router.get('/me/card', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const member = await prisma.member.findFirst({
      where: { userId: req.user!.userId },
      select: {
        id: true,
        memberCode: true,
        fullName: true,
        profilePhoto: true,
        status: true,
        family: { select: { familyCode: true, familyName: true } },
      },
    });
    if (!member) {
      res.status(404).json({ error: 'Member profile not found.' });
      return;
    }
    res.json({
      ...member,
      churchName: 'C.S.I. St. Michael & All Angels Church, Mudalur',
      verifyToken: `CSIM-VERIFY-${member.memberCode}-${member.id}`,
    });
  } catch (err) {
    console.error('me/card error:', err);
    res.status(500).json({ error: 'Failed to load membership card.' });
  }
});

// Admin / Pastor / Elder: list families with members
router.get(
  '/families/all',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const families = await prisma.family.findMany({
        where: authChurchId !== undefined ? { churchId: authChurchId } : undefined,
        include: {
          members: {
            select: { id: true, memberCode: true, fullName: true, relationship: true, status: true },
          },
        },
        orderBy: { familyName: 'asc' },
      });
      res.json(families);
    } catch (err) {
      console.error('get families error:', err);
      res.status(500).json({ error: 'Failed to fetch families.' });
    }
  }
);

// Admin / Pastor / Elder: get single family details
router.get(
  '/families/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) { res.status(400).json({ error: 'Invalid family ID' }); return; }
      const family = await prisma.family.findUnique({
        where: { id },
        include: {
          members: {
            select: {
              id: true,
              memberCode: true,
              fullName: true,
              profilePhoto: true,
              gender: true,
              relationship: true,
              status: true,
            },
            orderBy: { fullName: 'asc' },
          },
        },
      });
      if (!family) { res.status(404).json({ error: 'Family not found' }); return; }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (authChurchId !== undefined && family.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      res.json(family);
    } catch (err) {
      console.error('get family detail error:', err);
      res.status(500).json({ error: 'Failed to load family details.' });
    }
  }
);

// Admin: update family details
router.put(
  '/families/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.family.findUnique({ where: { id } });
      if (!existing) { res.status(404).json({ error: 'Family not found' }); return; }
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      const { familyName, headName, address, village } = req.body as {
        familyName?: string;
        headName?: string;
        address?: string;
        village?: string;
      };
      const updated = await prisma.family.update({
        where: { id },
        data: {
          ...(familyName ? { familyName: familyName.trim() } : {}),
          ...(headName !== undefined ? { headName: headName.trim() || null } : {}),
          ...(address !== undefined ? { address: address.trim() || null } : {}),
          ...(village !== undefined ? { village: village.trim() || null } : {}),
        },
      });
      res.json(updated);
    } catch (err) {
      console.error('update family error:', err);
      res.status(500).json({ error: 'Failed to update family.' });
    }
  }
);

// Admin: add existing member to family with relationship
router.post(
  '/families/:id/members',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const familyId = Number(req.params.id);
      const { memberId, relationship = 'Member' } = req.body as { memberId?: number; relationship?: string };
      if (!memberId) { res.status(400).json({ error: 'memberId is required' }); return; }

      const updated = await prisma.$transaction(async (tx) => {
        const m = await tx.member.update({
          where: { id: Number(memberId) },
          data: { familyId, relationship },
        });
        if (relationship === 'Head') {
          await tx.family.update({
            where: { id: familyId },
            data: { headName: m.fullName },
          });
        }
        return m;
      });

      await logActivity({
        userId: req.user?.userId,
        action: 'ADD_FAMILY_MEMBER',
        entity: 'Family',
        entityId: String(familyId),
        details: `Member ${memberId} -> ${relationship}`,
        ipAddress: req.ip,
      });
      res.json(updated);
    } catch (err) {
      console.error('add family member error:', err);
      res.status(500).json({ error: 'Failed to add member to family.' });
    }
  }
);

// Admin: archive/delete a family (unlinks members safely, tenant-scoped)
router.delete(
  '/families/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.family.findUnique({ where: { id } });
      if (!existing || (authChurchId && existing.churchId !== authChurchId)) {
        res.status(404).json({ error: 'Family not found in authorized church.' });
        return;
      }
      await prisma.member.updateMany({
        where: { familyId: id },
        data: { familyId: null, relationship: null },
      });
      await prisma.family.delete({ where: { id } });
      await logActivity({
        userId: req.user?.userId,
        action: 'ARCHIVE_FAMILY',
        entity: 'Family',
        entityId: String(id),
        details: `Archived family ${existing.familyName}`,
        ipAddress: req.ip,
      });
      res.json({ success: true });
    } catch (err) {
      console.error('archive family error:', err);
      res.status(500).json({ error: 'Failed to archive family.' });
    }
  }
);

// Admin: remove member from family (does not delete member)
router.delete(
  '/families/:id/members/:memberId',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const familyId = Number(req.params.id);
      const memberId = Number(req.params.memberId);
      const updated = await prisma.member.update({
        where: { id: memberId },
        data: { familyId: null, relationship: null },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'REMOVE_FAMILY_MEMBER',
        entity: 'Family',
        entityId: String(familyId),
        details: `Removed member ${memberId}`,
        ipAddress: req.ip,
      });
      res.json(updated);
    } catch (err) {
      console.error('remove family member error:', err);
      res.status(500).json({ error: 'Failed to remove member from family.' });
    }
  }
);

// Admin: create a family
router.post(
  '/families',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { familyCode, familyName, headName, address, village } = req.body as {
        familyCode?: string;
        familyName?: string;
        headName?: string;
        address?: string;
        village?: string;
      };
      if (!familyName?.trim()) {
        res.status(400).json({ error: 'Family name is required.' });
        return;
      }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const code = familyCode?.trim() || `FAM-${Date.now().toString().slice(-6)}`;
      const family = await prisma.family.create({
        data: {
          churchId: authChurchId ?? null,
          familyCode: code,
          familyName: familyName.trim(),
          headName: headName?.trim() || null,
          address: address?.trim() || null,
          village: village?.trim() || null,
        },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'CREATE_FAMILY',
        entity: 'Family',
        entityId: String(family.id),
        ipAddress: req.ip,
      });
      res.status(201).json(family);
    } catch (err) {
      console.error('create family error:', err);
      res.status(500).json({ error: 'Failed to create family.' });
    }
  }
);

// Admin: update member status (soft deactivate / restore / transfer)
router.patch(
  '/:id/status',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { status } = req.body as { status?: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'DECEASED' };
      if (!status || !['ACTIVE', 'INACTIVE', 'TRANSFERRED', 'DECEASED'].includes(status)) {
        res.status(400).json({ error: 'Valid membership status is required.' });
        return;
      }
      const updated = await prisma.member.update({ where: { id }, data: { status } });
      await logActivity({
        userId: req.user?.userId,
        action: 'UPDATE_MEMBER_STATUS',
        entity: 'Member',
        entityId: String(id),
        details: `Status -> ${status}`,
        ipAddress: req.ip,
      });
      res.json(updated);
    } catch (err) {
      console.error('update member status error:', err);
      res.status(500).json({ error: 'Failed to update member status.' });
    }
  }
);

// Admin: list & search members with combined filters
router.get(
  '/',
  requireAuth, enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { search, status, village, gender, familyId, ageGroup } = req.query as Record<string, string>;
      const where: Record<string, unknown> = {};
      if (req.user?.role === 'CHURCH_MEMBER') where.status = 'ACTIVE';
      if (authChurchId !== undefined) where.churchId = authChurchId;
      if (status) where.status = status;
      if (village) where.village = village;
      if (gender) where.gender = gender;
      if (familyId) where.familyId = Number(familyId);
      if (search) {
        where.OR = [
          { fullName: { contains: search } },
          { memberCode: { contains: search } },
          { phone: { contains: search } },
          { email: { contains: search } },
        ];
      }

      const members = await prisma.member.findMany({
        where,
        include: { family: true, ministry: true, anniversary: true, user: { select: { lastLoginAt: true } } },
        orderBy: { fullName: 'asc' },
      });

      const now = new Date();
      const filtered = ageGroup
        ? members.filter((m) => {
            if (!m.dateOfBirth) return false;
            let age = now.getUTCFullYear() - m.dateOfBirth.getUTCFullYear();
            const md = now.getUTCMonth() - m.dateOfBirth.getUTCMonth();
            if (md < 0 || (md === 0 && now.getUTCDate() < m.dateOfBirth.getUTCDate())) age--;
            if (ageGroup === 'CHILDREN') return age <= 12;
            if (ageGroup === 'YOUTH') return age >= 13 && age <= 35;
            if (ageGroup === 'ADULTS') return age >= 36 && age <= 59;
            if (ageGroup === 'SENIORS') return age >= 60;
            return true;
          })
        : members;

      const userIds = filtered.map((m) => m.userId).filter((id): id is number => id !== null);
      const activeTokens = userIds.length > 0
        ? await prisma.deviceToken.groupBy({
            by: ['userId'],
            where: {
              userId: { in: userIds },
              ...(authChurchId !== undefined ? { churchId: authChurchId } : {}),
              isActive: true,
            },
            _count: { _all: true },
          })
        : [];
      const activeUserSet = new Set(activeTokens.map((t) => t.userId));
      const memberships = userIds.length && authChurchId !== undefined
        ? await prisma.memberChurch.findMany({
            where: { userId: { in: userIds }, churchId: authChurchId, isActive: true },
            select: { userId: true, approvalStatus: true },
          })
        : [];
      const approvalByUser = new Map(memberships.map((mc) => [mc.userId, mc.approvalStatus]));
      res.json(
        filtered.map((m) => {
          const approval = m.userId ? approvalByUser.get(m.userId) : undefined;
          let appStatus: 'CONNECTED' | 'PENDING_APPROVAL' | 'REJECTED' | 'NOT_CONNECTED' = 'NOT_CONNECTED';
          if (approval === 'APPROVED') {
            appStatus = 'CONNECTED';
          } else if (approval === 'PENDING') {
            appStatus = 'PENDING_APPROVAL';
          } else if (approval === 'REJECTED') {
            appStatus = 'REJECTED';
          } else if (m.userId && activeUserSet.has(m.userId) && authChurchId === undefined) {
            appStatus = 'CONNECTED';
          }
          return {
            ...m,
            appStatus,
            appConnected: appStatus === 'CONNECTED',
          };
        })
      );
    } catch (err) {
      console.error('get members error:', err);
      res.status(500).json({ error: 'Failed to fetch members' });
    }
  }
);

// Admin: download official Excel import template
router.get(
  '/import/template',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  (_req: Request, res: Response) => {
    const sample = [
      {
        'Member Code': 'CSIM-1001',
        'Full Name': 'John Samuel',
        Gender: 'MALE',
        'Date of Birth': '1985-05-14',
        Phone: '+919876543210',
        Email: 'john.samuel@example.com',
        'Family Code': 'FAM-001',
        'Family Name': 'Samuel Family',
        Locality: 'East Street',
        Village: 'Mudalur',
        Address: '12 East Street, Mudalur',
        Status: 'ACTIVE',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Members Template');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename="mudalur-members-import-template.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  }
);

// Admin: download official CSV import template
router.get(
  '/import/template-csv',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  (_req: Request, res: Response) => {
    const csv = [
      'Member Code,Full Name,Gender,Date of Birth,Phone,Email,Family Code,Family Name,Locality,Village,Address,Status',
      'CSIM-1001,John Samuel,MALE,1985-05-14,+919876543210,john.samuel@example.com,FAM-001,Samuel Family,East Street,Mudalur,"12 East Street, Mudalur",ACTIVE',
    ].join('\n');
    res.setHeader('Content-Disposition', 'attachment; filename="mudalur-members-import-template.csv"');
    res.setHeader('Content-Type', 'text/csv');
    res.send(csv);
  }
);

// Admin: preview & validate Excel/CSV upload
router.post(
  '/import/preview',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  handleImportUpload,
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please upload an Excel (.xlsx) or CSV (.csv) file.' });
        return;
      }
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      const existing = await prisma.member.findMany({
        select: { memberCode: true, phone: true, email: true },
      });
      const existingCodes = new Set(existing.map((m) => m.memberCode.toLowerCase()));
      const existingPhones = new Set(existing.map((m) => m.phone));
      const existingEmails = new Set(existing.filter((m) => m.email).map((m) => m.email!.toLowerCase()));

      const validRows: Record<string, unknown>[] = [];
      const duplicateRows: { rowNumber: number; identifier: string; message: string }[] = [];
      const invalidRows: { rowNumber: number; identifier: string; message: string }[] = [];

      rawRows.forEach((row, idx) => {
        const rowNumber = idx + 2;
        const fullName = String(row['Full Name'] || row['fullName'] || '').trim();
        const phone = String(row['Phone'] || row['phone'] || '').trim();
        const email = String(row['Email'] || row['email'] || '').trim().toLowerCase();
        const memberCode = String(row['Member Code'] || row['memberCode'] || '').trim() || `CSIM-${Date.now().toString().slice(-5)}-${idx + 1}`;

        if (!fullName || !phone) {
          invalidRows.push({
            rowNumber,
            identifier: fullName || phone || `Row ${rowNumber}`,
            message: 'Full Name and Phone are required.',
          });
          return;
        }

        if (
          existingCodes.has(memberCode.toLowerCase()) ||
          existingPhones.has(phone) ||
          (email && existingEmails.has(email))
        ) {
          duplicateRows.push({
            rowNumber,
            identifier: email || phone || memberCode,
            message: 'Duplicate member (code, phone, or email already exists).',
          });
          return;
        }

        existingCodes.add(memberCode.toLowerCase());
        existingPhones.add(phone);
        if (email) existingEmails.add(email);

        validRows.push({
          rowNumber,
          memberCode,
          fullName,
          phone,
          email: email || null,
          gender: String(row['Gender'] || row['gender'] || '').toUpperCase() || null,
          dateOfBirth: String(row['Date of Birth'] || row['dateOfBirth'] || '').trim() || null,
          familyCode: String(row['Family Code'] || row['familyCode'] || '').trim() || null,
          familyName: String(row['Family Name'] || row['familyName'] || '').trim() || null,
          locality: String(row['Locality'] || row['locality'] || '').trim() || null,
          village: String(row['Village'] || row['village'] || '').trim() || null,
          address: String(row['Address'] || row['address'] || '').trim() || null,
        });
      });

      res.json({
        fileName: req.file.originalname,
        totalRows: rawRows.length,
        validRows,
        duplicateRows,
        invalidRows,
      });
    } catch (err) {
      console.error('import/preview error:', err);
      res.status(500).json({ error: 'Failed to parse uploaded file.' });
    }
  }
);

// Admin: confirm & execute transactional bulk import
router.post(
  '/import/confirm',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { fileName, validRows = [], duplicateRows = [], invalidRows = [] } = req.body as {
        fileName?: string;
        validRows?: Array<{
          rowNumber: number;
          memberCode: string;
          fullName: string;
          phone: string;
          email?: string | null;
          gender?: 'MALE' | 'FEMALE' | 'OTHER' | null;
          dateOfBirth?: string | null;
          familyCode?: string | null;
          familyName?: string | null;
          locality?: string | null;
          village?: string | null;
          address?: string | null;
        }>;
        duplicateRows?: Array<{ rowNumber: number; identifier: string; message: string }>;
        invalidRows?: Array<{ rowNumber: number; identifier: string; message: string }>;
      };

      let importedCount = 0;
      const failedRows: Array<{ rowNumber: number; identifier: string; message: string }> = [];

      await prisma.$transaction(async (tx) => {
        for (const r of validRows) {
          try {
            let familyId: number | null = null;
            if (r.familyCode) {
              const fam = await tx.family.upsert({
                where: { familyCode: r.familyCode },
                update: {},
                create: {
                  familyCode: r.familyCode,
                  familyName: r.familyName || `${r.fullName} Family`,
                  village: r.village || null,
                  address: r.address || null,
                },
              });
              familyId = fam.id;
            }

            await tx.member.create({
              data: {
                memberCode: r.memberCode,
                fullName: r.fullName,
                phone: r.phone,
                email: r.email || null,
                gender: r.gender === 'MALE' || r.gender === 'FEMALE' || r.gender === 'OTHER' ? r.gender : null,
                dateOfBirth: r.dateOfBirth ? new Date(r.dateOfBirth) : null,
                familyId,
                locality: r.locality || null,
                village: r.village || null,
                address: r.address || null,
                status: 'ACTIVE',
              },
            });
            importedCount++;
          } catch (e) {
            failedRows.push({
              rowNumber: r.rowNumber,
              identifier: r.email || r.phone || r.memberCode,
              message: e instanceof Error ? e.message : 'Insert failed',
            });
          }
        }

        const allErrors = [
          ...duplicateRows.map((d) => ({ ...d, errorType: 'DUPLICATE' })),
          ...invalidRows.map((i) => ({ ...i, errorType: 'INVALID' })),
          ...failedRows.map((f) => ({ ...f, errorType: 'FAILED' })),
        ];

        await tx.importHistory.create({
          data: {
            fileName: fileName || 'bulk-import.xlsx',
            uploadedBy: req.user?.fullName || 'Admin',
            totalRows: validRows.length + duplicateRows.length + invalidRows.length,
            importedCount,
            duplicateCount: duplicateRows.length,
            invalidCount: invalidRows.length,
            failedCount: failedRows.length,
            errors: {
              create: allErrors.slice(0, 200),
            },
          },
        });
      });

      await logActivity({
        userId: req.user?.userId,
        action: 'BULK_IMPORT_MEMBERS',
        entity: 'Member',
        details: `Imported ${importedCount} members from ${fileName || 'file'}`,
        ipAddress: req.ip,
      });

      res.json({
        importedCount,
        duplicateCount: duplicateRows.length,
        invalidCount: invalidRows.length,
        failedCount: failedRows.length,
        failedRows,
      });
    } catch (err) {
      console.error('import/confirm error:', err);
      res.status(500).json({ error: 'Bulk import failed.' });
    }
  }
);

// Admin: get bulk import history
router.get(
  '/import/history',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const history = await prisma.importHistory.findMany({
        include: { errors: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      res.json(history);
    } catch (err) {
      console.error('import/history error:', err);
      res.status(500).json({ error: 'Failed to load import history.' });
    }
  }
);

// Admin: export members to Excel
router.get(
  '/export/excel',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const members = await prisma.member.findMany({
        where: authChurchId !== undefined ? { churchId: authChurchId } : undefined,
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
router.get('/:id', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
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
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (isAdmin && authChurchId !== undefined && member.churchId !== authChurchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const memberCode =
        data.memberCode || `CSIM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const dob = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
      const anniv = data.weddingAnniversary ? new Date(data.weddingAnniversary) : null;

      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const member = await prisma.member.create({
        data: {
          churchId: authChurchId ?? null,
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

router.put('/:id', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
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
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (isAdmin && authChurchId !== undefined && existing.churchId !== authChurchId) {
      res.status(403).json({ error: 'Access denied for this church.' });
      return;
    }

    const body = req.body;
    const dobRaw = body.dob || body.dateOfBirth;
    const updateData = isAdmin
      ? {
          fullName: body.fullName,
          gender: body.gender,
          dateOfBirth: body.dateOfBirth === null || body.dob === null ? null : dobRaw ? new Date(dobRaw) : undefined,
          profilePhoto: body.profilePhoto !== undefined ? body.profilePhoto : undefined,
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

    if (isAdmin && dobRaw) {
      const d = new Date(dobRaw);
      if (!Number.isNaN(d.getTime())) {
        await prisma.birthday.upsert({
          where: { memberId: id },
          update: { birthDate: d, birthMonth: d.getUTCMonth() + 1, birthDay: d.getUTCDate() },
          create: { memberId: id, birthDate: d, birthMonth: d.getUTCMonth() + 1, birthDay: d.getUTCDate() },
        });
      }
    }

    if (isAdmin && body.weddingAnniversary) {
      const a = new Date(body.weddingAnniversary);
      if (!Number.isNaN(a.getTime())) {
        await prisma.anniversary.upsert({
          where: { memberId: id },
          update: {
            anniversaryDate: a,
            annivMonth: a.getUTCMonth() + 1,
            annivDay: a.getUTCDate(),
            ...(body.spouseName !== undefined ? { spouseName: body.spouseName } : {}),
            ...(body.couplePhoto !== undefined ? { couplePhoto: body.couplePhoto } : {}),
          },
          create: {
            memberId: id,
            anniversaryDate: a,
            annivMonth: a.getUTCMonth() + 1,
            annivDay: a.getUTCDate(),
            spouseName: body.spouseName || null,
            couplePhoto: body.couplePhoto || null,
          },
        });
      }
    }

    res.json(updated);
  } catch (err) {
    console.error('update member error:', err);
    res.status(500).json({ error: 'Failed to update member' });
  }
});

router.delete(
  '/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.member.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Member not found' });
        return;
      }
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      const permanent = req.query.permanent === 'true';
      if (permanent) {
        await prisma.$transaction(async (tx) => {
          if (existing.churchId && (existing.email || existing.phone)) {
            await tx.churchInvitation.updateMany({
              where: {
                churchId: existing.churchId,
                status: { in: ['PENDING', 'SENT', 'SHARED'] },
                OR: [
                  ...(existing.email ? [{ invitedEmail: existing.email.trim().toLowerCase() }] : []),
                  ...(existing.phone ? [{ invitedEmail: existing.phone }] : []),
                ],
              },
              data: { status: 'REVOKED' },
            });
          }
          if (existing.userId && existing.churchId) {
            await tx.memberChurch.deleteMany({
              where: { userId: existing.userId, churchId: existing.churchId },
            });
          }
          await tx.member.delete({ where: { id } });
          if (existing.userId) {
            const [remainingMemberships, remainingMembers] = await Promise.all([
              tx.memberChurch.count({ where: { userId: existing.userId } }),
              tx.member.count({ where: { userId: existing.userId } }),
            ]);
            if (remainingMemberships === 0 && remainingMembers === 0) {
              try {
                await tx.user.delete({ where: { id: existing.userId } });
              } catch {
                // Keep user row if referenced by historical logs/requests
              }
            }
          }
        });
        await logActivity({
          userId: req.user?.userId,
          action: 'DELETE_MEMBER',
          entity: 'Member',
          entityId: String(id),
          details: `Deleted member ${existing.fullName} from church ${existing.churchId ?? 'unknown'}`,
        });
        res.json({ message: 'Member deleted from this church' });
        return;
      }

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

const GREETING_TITLE_MAX = 150;
const GREETING_MESSAGE_MAX = 2000;
const GREETING_EMAIL_CONCURRENCY = 5;

router.post(
  '/send-greeting',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      // A greeting must always target exactly one church. A Super Admin without an
      // active church (X-Church-Id) would otherwise email members of every church.
      if (authChurchId === undefined || authChurchId === null) {
        res.status(400).json({ error: 'Select a church before sending a greeting.' });
        return;
      }

      const title = String(req.body?.title || '').trim();
      const message = String(req.body?.message || '').trim();
      if (!title || !message) {
        res.status(400).json({ error: 'Greeting title and message are required.' });
        return;
      }
      if (title.length > GREETING_TITLE_MAX || message.length > GREETING_MESSAGE_MAX) {
        res.status(400).json({
          error: `Title must be at most ${GREETING_TITLE_MAX} characters and message at most ${GREETING_MESSAGE_MAX}.`,
        });
        return;
      }

      const members = await prisma.member.findMany({
        where: { churchId: authChurchId, status: 'ACTIVE', isSyntheticQaTest: false },
        select: { id: true, userId: true, email: true },
      });

      // Respect members who turned off GENERAL notifications for this church.
      const memberUserIds = Array.from(
        new Set(members.map((m) => m.userId).filter((id): id is number => Boolean(id)))
      );
      const optedOut = new Set(
        memberUserIds.length === 0
          ? []
          : (
              await prisma.notificationPreference.findMany({
                where: { churchId: authChurchId, category: 'GENERAL', enabled: false, userId: { in: memberUserIds } },
                select: { userId: true },
              })
            ).map((p) => p.userId)
      );
      const recipients = members.filter((m) => !(m.userId && optedOut.has(m.userId)));
      const skippedOptOut = members.length - recipients.length;

      const emails = Array.from(
        new Set(recipients.map((m) => m.email?.trim().toLowerCase()).filter(Boolean) as string[])
      );
      let sentCount = 0;
      let failedCount = 0;
      for (let i = 0; i < emails.length; i += GREETING_EMAIL_CONCURRENCY) {
        const batch = emails.slice(i, i + GREETING_EMAIL_CONCURRENCY);
        const results = await Promise.allSettled(batch.map((email) => sendCelebrationEmail(email, title, message)));
        for (const result of results) {
          if (result.status === 'fulfilled') {
            sentCount++;
          } else {
            failedCount++;
            console.error('send-greeting email failed:', result.reason instanceof Error ? result.reason.message : result.reason);
          }
        }
      }

      const userIds = Array.from(
        new Set(recipients.map((m) => m.userId).filter((id): id is number => Boolean(id)))
      );
      if (userIds.length > 0) {
        await prisma.notification.createMany({
          data: userIds.map((userId) => ({
            churchId: authChurchId,
            userId,
            category: 'GENERAL',
            title,
            message,
          })),
        });
      }

      await logActivity({
        userId: req.user?.userId,
        action: 'SEND_GREETING',
        entity: 'Church',
        entityId: String(authChurchId),
        details: `"${title}" sent=${sentCount} failed=${failedCount} optedOut=${skippedOptOut} notified=${userIds.length}`,
        ipAddress: req.ip,
      });

      res.json({ sentCount, failedCount, skippedOptOut, notifiedUsers: userIds.length });
    } catch (err) {
      console.error('send-greeting error:', err);
      res.status(500).json({ error: 'Failed to send festival greeting.' });
    }
  }
);

import fs from 'node:fs';
import path from 'node:path';

const celebrationsUploadDir = path.resolve(process.cwd(), 'uploads/celebrations');
const celebrationUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(celebrationsUploadDir, { recursive: true });
      cb(null, celebrationsUploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '.jpg') || '.jpg';
      cb(null, `cel-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed.'));
  },
});

// Member self-service: upload celebration photo (profile or couple)
router.post(
  '/me/celebrations/photo',
  requireAuth,
  enforceTenantScope,
  celebrationUpload.single('photo'),
  (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'No image file uploaded.' });
      return;
    }
    const buf = fs.readFileSync(req.file.path);
    const mime = req.file.mimetype || 'image/jpeg';
    const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
    try {
      fs.unlinkSync(req.file.path);
    } catch {
      // ignore temp file cleanup error
    }
    res.status(201).json({ url: dataUrl });
  }
);

// Member self-service: submit profile photo, DOB, and wedding anniversary details for Admin approval
router.put('/me/celebrations', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const member = await prisma.member.findFirst({
      where: { userId, ...(authChurchId ? { churchId: authChurchId } : {}) },
    });
    if (!member) {
      res.status(404).json({ error: 'Member profile not found.' });
      return;
    }
    const { category, profilePhoto, dob, isMarried, spouseName, weddingAnniversary, couplePhoto } = req.body as {
      category?: 'BIRTHDAY' | 'ANNIVERSARY';
      profilePhoto?: string;
      dob?: string;
      isMarried?: boolean;
      spouseName?: string;
      weddingAnniversary?: string;
      couplePhoto?: string;
    };

    if (profilePhoto && typeof profilePhoto === 'string') {
      await prisma.member.update({
        where: { id: member.id },
        data: { profilePhoto: profilePhoto.trim() },
      });
    }

    const submitBirthday = category === 'BIRTHDAY' || (!category && Boolean(dob || profilePhoto));
    const submitAnniversary = category === 'ANNIVERSARY' || (!category && Boolean(isMarried && (weddingAnniversary || spouseName || couplePhoto)));

    if (submitBirthday) {
      await logActivity({
        userId,
        action: 'MEMBER_CELEBRATION_SUBMISSION',
        entity: 'Member',
        entityId: String(member.id),
        details: JSON.stringify({
          category: 'BIRTHDAY',
          status: 'PENDING_APPROVAL',
          dob: dob || null,
          isMarried: Boolean(isMarried),
          spouseName: null,
          weddingAnniversary: null,
          hasCouplePhoto: false,
          couplePhoto: null,
        }),
        ipAddress: req.ip,
      });
    }

    if (submitAnniversary) {
      await logActivity({
        userId,
        action: 'MEMBER_CELEBRATION_SUBMISSION',
        entity: 'Member',
        entityId: String(member.id),
        details: JSON.stringify({
          category: 'ANNIVERSARY',
          status: 'PENDING_APPROVAL',
          dob: null,
          isMarried: true,
          spouseName: spouseName?.trim() || null,
          weddingAnniversary: weddingAnniversary || null,
          hasCouplePhoto: Boolean(couplePhoto),
          couplePhoto: couplePhoto || null,
        }),
        ipAddress: req.ip,
      });
    }

    res.json({
      submitted: true,
      status: 'PENDING_APPROVAL',
      message: 'Your profile and celebration details have been submitted for Admin approval.',
    });
  } catch (err) {
    console.error('me/celebrations error:', err);
    res.status(500).json({ error: 'Failed to submit celebration details.' });
  }
});

// Member: view latest celebration submission status
router.get('/me/celebrations', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const latest = await prisma.activityLog.findFirst({
      where: { userId, action: { in: ['MEMBER_CELEBRATION_SUBMISSION', 'MEMBER_CELEBRATION_REVIEW'] } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ submission: latest ? { id: latest.id, action: latest.action, details: latest.details, createdAt: latest.createdAt } : null });
  } catch (err) {
    console.error('get me/celebrations error:', err);
    res.status(500).json({ error: 'Failed to load celebration status.' });
  }
});

// Admin: list pending member celebration submissions for the current church
router.get(
  '/celebrations/submissions',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const churchMembers = await prisma.member.findMany({
        where: authChurchId ? { churchId: authChurchId } : {},
        select: {
          id: true,
          fullName: true,
          memberCode: true,
          phone: true,
          profilePhoto: true,
          anniversary: { select: { couplePhoto: true, anniversaryDate: true, spouseName: true } },
        },
      });
      const memberMap = new Map(churchMembers.map((m) => [String(m.id), m]));
      const memberIds = churchMembers.map((m) => String(m.id));
      if (memberIds.length === 0) {
        res.json({ submissions: [] });
        return;
      }
      const logs = await prisma.activityLog.findMany({
        where: {
          action: { in: ['MEMBER_CELEBRATION_SUBMISSION', 'MEMBER_CELEBRATION_REVIEW'] },
          entity: 'Member',
          entityId: { in: memberIds },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      const reviewedSubmissionIds = new Set<number>();
      for (const l of logs) {
        if (l.action === 'MEMBER_CELEBRATION_REVIEW' && l.details) {
          try {
            const parsed = JSON.parse(l.details) as { submissionId?: number; submissionLogId?: number };
            const reviewedId = parsed.submissionId || parsed.submissionLogId;
            if (reviewedId) reviewedSubmissionIds.add(reviewedId);
          } catch {
            // ignore
          }
        }
      }
      const latestByMemberCategory = new Map<string, typeof logs[number]>();
      for (const l of logs) {
        if (l.action === 'MEMBER_CELEBRATION_SUBMISSION' && !reviewedSubmissionIds.has(l.id)) {
          let cat = 'BIRTHDAY';
          try {
            const p = l.details ? (JSON.parse(l.details) as { category?: string; weddingAnniversary?: string }) : {};
            cat = p.category || (p.weddingAnniversary ? 'ANNIVERSARY' : 'BIRTHDAY');
          } catch {
            cat = 'BIRTHDAY';
          }
          const key = `${l.entityId}:${cat}`;
          if (l.entityId && !latestByMemberCategory.has(key)) {
            latestByMemberCategory.set(key, l);
          }
        }
      }
      const submissions = Array.from(latestByMemberCategory.values()).map((l) => {
        const m = l.entityId ? memberMap.get(l.entityId) : undefined;
        let parsed: Record<string, unknown> = {};
        try {
          parsed = l.details ? (JSON.parse(l.details) as Record<string, unknown>) : {};
        } catch {
          parsed = {};
        }
        return {
          id: l.id,
          category: (parsed.category as string) || (parsed.weddingAnniversary ? 'ANNIVERSARY' : 'BIRTHDAY'),
          memberId: m?.id || Number(l.entityId),
          memberName: m?.fullName || 'Member',
          phone: m?.phone || '',
          profilePhoto: m?.profilePhoto || null,
          dob: (parsed.dob as string) || null,
          isMarried: Boolean(parsed.isMarried),
          spouseName: (parsed.spouseName as string) || null,
          weddingAnniversary: (parsed.weddingAnniversary as string) || null,
          couplePhoto: (parsed.couplePhoto as string) || m?.anniversary?.couplePhoto || null,
          member: {
            id: m?.id || Number(l.entityId),
            fullName: m?.fullName || 'Member',
            memberCode: m?.memberCode || '',
            phone: m?.phone || '',
            profilePhoto: m?.profilePhoto || null,
          },
          details: {
            dob: (parsed.dob as string) || null,
            isMarried: Boolean(parsed.isMarried),
            spouseName: (parsed.spouseName as string) || null,
            weddingAnniversary: (parsed.weddingAnniversary as string) || null,
            hasCouplePhoto: Boolean(parsed.hasCouplePhoto),
          },
          createdAt: l.createdAt,
        };
      });
      res.json({ submissions });
    } catch (err) {
      console.error('list celebrations/submissions error:', err);
      res.status(500).json({ error: 'Failed to load pending celebration submissions.' });
    }
  }
);

// Admin: approve, reject, or request correction for a member celebration submission
router.post(
  '/celebrations/submissions/:logId/review',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const logId = Number(req.params.logId);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { decision, reason } = req.body as { decision?: 'APPROVE' | 'REJECT' | 'CORRECTION_REQUESTED'; reason?: string };
      if (!Number.isInteger(logId) || logId <= 0 || !decision || !['APPROVE', 'REJECT', 'CORRECTION_REQUESTED'].includes(decision)) {
        res.status(400).json({ error: 'Valid logId and decision are required.' });
        return;
      }
      if ((decision === 'REJECT' || decision === 'CORRECTION_REQUESTED') && !reason?.trim()) {
        res.status(400).json({ error: 'A reason is required when rejecting or requesting corrections.' });
        return;
      }
      const submission = await prisma.activityLog.findUnique({ where: { id: logId } });
      if (!submission || submission.action !== 'MEMBER_CELEBRATION_SUBMISSION') {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const memberId = Number(submission.entityId);
      const member = await prisma.member.findUnique({ where: { id: memberId } });
      if (!member || (authChurchId !== undefined && member.churchId !== authChurchId)) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      const payload = JSON.parse(submission.details || '{}') as {
        dob?: string | null;
        isMarried?: boolean;
        spouseName?: string | null;
        weddingAnniversary?: string | null;
        couplePhoto?: string | null;
      };
      if (decision === 'APPROVE') {
        if (payload.dob) {
          const d = new Date(payload.dob);
          if (!Number.isNaN(d.getTime())) {
            await prisma.member.update({ where: { id: member.id }, data: { dateOfBirth: d } });
            await prisma.birthday.upsert({
              where: { memberId: member.id },
              update: { birthDate: d, birthMonth: d.getUTCMonth() + 1, birthDay: d.getUTCDate() },
              create: { memberId: member.id, birthDate: d, birthMonth: d.getUTCMonth() + 1, birthDay: d.getUTCDate() },
            });
          }
        }
        if (payload.isMarried && payload.weddingAnniversary) {
          const a = new Date(payload.weddingAnniversary);
          if (!Number.isNaN(a.getTime())) {
            await prisma.anniversary.upsert({
              where: { memberId: member.id },
              update: {
                anniversaryDate: a,
                annivMonth: a.getUTCMonth() + 1,
                annivDay: a.getUTCDate(),
                spouseName: payload.spouseName || null,
                ...(payload.couplePhoto ? { couplePhoto: payload.couplePhoto } : {}),
              },
              create: {
                memberId: member.id,
                anniversaryDate: a,
                annivMonth: a.getUTCMonth() + 1,
                annivDay: a.getUTCDate(),
                spouseName: payload.spouseName || null,
                couplePhoto: payload.couplePhoto || null,
              },
            });
          }
        }
      }
      await logActivity({
        userId: submission.userId ?? req.user?.userId,
        action: 'MEMBER_CELEBRATION_REVIEW',
        entity: 'Member',
        entityId: String(member.id),
        details: JSON.stringify({ submissionId: logId, status: decision === 'APPROVE' ? 'APPROVED' : decision, reason: reason?.trim() || null, reviewedBy: req.user?.userId }),
        ipAddress: req.ip,
      });
      res.json({ reviewed: true, status: decision === 'APPROVE' ? 'APPROVED' : decision });
    } catch (err) {
      console.error('review celebration submission error:', err);
      res.status(500).json({ error: 'Failed to review celebration submission.' });
    }
  }
);

export default router;
