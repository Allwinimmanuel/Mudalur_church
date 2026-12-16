import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { requireApprovedMembership, enforceTenantScope } from '../middleware/churchAuth';
import {
  saveChurchLogo,
  deleteChurchLogoFile,
  decodeLogoDataUrl,
  LogoValidationError,
  ValidatedLogo,
} from '../lib/logoStorage';

const router = Router();

// Public: Look up an active church by Unique Church ID (e.g., CH001)
router.get('/churches/lookup/:code', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const church = await prisma.church.findUnique({
      where: { churchCode: code },
      select: {
        id: true,
        churchCode: true,
        name: true,
        denomination: true,
        state: true,
        district: true,
        city: true,
        address: true,
        logoUrl: true,
        pastorName: true,
        isActive: true,
      },
    });
    if (!church || !church.isActive) {
      res.status(404).json({ message: 'Church not found or inactive.' });
      return;
    }
    res.json({ church });
  } catch {
    res.status(500).json({ message: 'Failed to look up church.' });
  }
});

// Member: Get authenticated member's Primary & Secondary church memberships
router.get('/churches/my-memberships', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const onlyApproved = req.query.approved === 'true';
    const memberships = await prisma.memberChurch.findMany({
      where: {
        userId,
        isActive: true,
        ...(onlyApproved ? { approvalStatus: 'APPROVED' } : {}),
      },
      include: { church: true },
      orderBy: [{ membershipType: 'asc' }, { createdAt: 'asc' }],
    });
    res.json({ memberships });
  } catch {
    res.status(500).json({ message: 'Failed to load church memberships.' });
  }
});

// Member: Join a church as PRIMARY or SECONDARY using Unique Church ID (always starts PENDING)
router.post('/churches/join', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { churchCode, membershipType } = req.body as {
      churchCode?: string;
      membershipType?: 'PRIMARY' | 'SECONDARY';
    };
    const code = String(churchCode || '').trim().toUpperCase();
    const type = membershipType === 'SECONDARY' ? 'SECONDARY' : 'PRIMARY';

    const church = await prisma.church.findUnique({ where: { churchCode: code } });
    if (!church || !church.isActive) {
      res.status(404).json({ message: 'Invalid or inactive Church ID.' });
      return;
    }

    const existing = await prisma.memberChurch.findUnique({
      where: { userId_churchId: { userId, churchId: church.id } },
    });
    if (existing) {
      res.status(409).json({ message: 'You have already requested or joined this church.' });
      return;
    }

    const membership = await prisma.memberChurch.create({
      data: {
        userId,
        churchId: church.id,
        membershipType: type,
        approvalStatus: 'PENDING',
      },
      include: { church: true },
    });
    res.status(201).json({ membership });
  } catch {
    res.status(500).json({ message: 'Failed to join church.' });
  }
});

// Admin: List pending membership requests (strictly scoped to admin's approved church)
router.get(
  '/admin/memberships/pending',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const requestedChurchId = req.query.churchId ? Number(req.query.churchId) : undefined;
      const isSuperAdmin = req.user!.role === 'SUPER_ADMIN';

      let allowedChurchIds: number[] | undefined;
      if (!isSuperAdmin) {
        const adminMemberships = await prisma.memberChurch.findMany({
          where: { userId: req.user!.userId, approvalStatus: 'APPROVED', isActive: true },
          select: { churchId: true },
        });
        allowedChurchIds = adminMemberships.map((m) => m.churchId);
        if (requestedChurchId && !allowedChurchIds.includes(requestedChurchId)) {
          res.status(403).json({ message: 'Access denied for this church.' });
          return;
        }
      }

      const memberships = await prisma.memberChurch.findMany({
        where: {
          approvalStatus: 'PENDING',
          ...(requestedChurchId
            ? { churchId: requestedChurchId }
            : allowedChurchIds
              ? { churchId: { in: allowedChurchIds } }
              : {}),
        },
        include: { church: true },
        orderBy: { createdAt: 'desc' },
      });
      const userIds = Array.from(new Set(memberships.map((m) => m.userId)));
      const users = userIds.length
        ? await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: {
              id: true,
              fullName: true,
              phone: true,
              member: { select: { id: true, fullName: true, email: true, phone: true } },
            },
          })
        : [];
      const userById = new Map(users.map((u) => [u.id, u]));
      res.json({
        memberships: memberships.map((m) => ({
          ...m,
          user: userById.get(m.userId) ?? null,
        })),
      });
    } catch {
      res.status(500).json({ message: 'Failed to load pending memberships.' });
    }
  }
);

// Admin: Approve membership (strictly scoped to admin's approved church)
router.patch(
  '/admin/memberships/:id/approve',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const target = await prisma.memberChurch.findUnique({ where: { id } });
      if (!target) {
        res.status(404).json({ message: 'Membership request not found.' });
        return;
      }

      if (req.user!.role !== 'SUPER_ADMIN') {
        const adminMembership = await prisma.memberChurch.findUnique({
          where: { userId_churchId: { userId: req.user!.userId, churchId: target.churchId } },
        });
        if (!adminMembership || !adminMembership.isActive || adminMembership.approvalStatus !== 'APPROVED') {
          res.status(403).json({ message: 'Access denied. You cannot approve memberships for another church.' });
          return;
        }
      }

      const membership = await prisma.memberChurch.update({
        where: { id },
        data: { approvalStatus: 'APPROVED', isActive: true },
        include: { church: true },
      });
      await prisma.notification.create({
        data: {
          churchId: target.churchId,
          userId: target.userId,
          category: 'GENERAL',
          title: 'Membership Approved',
          message: `Your membership request for ${membership.church.name} has been approved.`,
          dedupKey: `MEMBERSHIP_APPROVED:${id}`,
        },
      }).catch(() => {});
      res.json({ membership, message: 'Membership approved.' });
    } catch {
      res.status(500).json({ message: 'Failed to approve membership.' });
    }
  }
);

// Admin: Reject membership (strictly scoped to admin's approved church)
router.patch(
  '/admin/memberships/:id/reject',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const target = await prisma.memberChurch.findUnique({ where: { id } });
      if (!target) {
        res.status(404).json({ message: 'Membership request not found.' });
        return;
      }

      if (req.user!.role !== 'SUPER_ADMIN') {
        const adminMembership = await prisma.memberChurch.findUnique({
          where: { userId_churchId: { userId: req.user!.userId, churchId: target.churchId } },
        });
        if (!adminMembership || !adminMembership.isActive || adminMembership.approvalStatus !== 'APPROVED') {
          res.status(403).json({ message: 'Access denied. You cannot reject memberships for another church.' });
          return;
        }
      }

      const membership = await prisma.memberChurch.update({
        where: { id },
        data: { approvalStatus: 'REJECTED', isActive: false },
        include: { church: true },
      });
      await prisma.notification.create({
        data: {
          churchId: target.churchId,
          userId: target.userId,
          category: 'GENERAL',
          title: 'Membership Update',
          message: `Your membership request for ${membership.church.name} was not approved.`,
          dedupKey: `MEMBERSHIP_REJECTED:${id}`,
        },
      }).catch(() => {});
      res.json({ membership, message: 'Membership rejected.' });
    } catch {
      res.status(500).json({ message: 'Failed to reject membership.' });
    }
  }
);

// Member (Approved): Get PUBLISHED Order of Service for a specific church
router.get(
  '/order-of-service',
  requireAuth,
  requireApprovedMembership,
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.query.churchId);
      const startOfToday = new Date();
      startOfToday.setUTCHours(0, 0, 0, 0);
      const orders = await prisma.orderOfService.findMany({
        where: { churchId, status: 'PUBLISHED', serviceDate: { gte: startOfToday } },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { serviceDate: 'asc' },
        take: 10,
      });
      res.json({ orders });
    } catch {
      res.status(500).json({ message: 'Failed to load Order of Service.' });
    }
  }
);

// Admin: Get all Orders of Service (Draft + Published) for a church
router.get(
  '/admin/order-of-service',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const churchId = authChurchId ?? (Number(req.query.churchId) || 1);
      const orders = await prisma.orderOfService.findMany({
        where: { churchId },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { serviceDate: 'desc' },
      });
      res.json({ orders });
    } catch {
      res.status(500).json({ message: 'Failed to load Order of Service.' });
    }
  }
);

// Admin: Create Order of Service
router.post(
  '/order-of-service',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { churchId, title, serviceDate, serviceTime, worshipType, status, items } = req.body;
      const order = await prisma.orderOfService.create({
        data: {
          churchId: authChurchId ?? (Number(churchId) || 1),
          title: String(title || 'Sunday Worship Service'),
          serviceDate: serviceDate ? new Date(serviceDate) : new Date(),
          serviceTime: serviceTime || null,
          worshipType: worshipType || null,
          status: status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
          items: {
            create: Array.isArray(items)
              ? items.map((it: any, idx: number) => ({
                  sortOrder: idx + 1,
                  itemType: String(it.itemType || 'PROGRAMME'),
                  title: String(it.title || ''),
                  assignedPerson: it.assignedPerson || null,
                  bibleReference: it.bibleReference || null,
                  songInfo: it.songInfo || null,
                  notes: it.notes || null,
                }))
              : [],
          },
        },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
      });
      res.status(201).json({ order });
    } catch {
      res.status(500).json({ message: 'Failed to create Order of Service.' });
    }
  }
);

// Admin: Update / Publish / Reorder Order of Service
router.put(
  '/order-of-service/:id',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.orderOfService.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Order of Service not found.' });
        return;
      }
      if (authChurchId && existing.churchId !== authChurchId) {
        res.status(403).json({ message: 'Forbidden: cross-church access denied.' });
        return;
      }
      const { title, serviceDate, serviceTime, worshipType, status, items } = req.body;

      const order = await prisma.$transaction(async (tx) => {
        if (Array.isArray(items)) {
          await tx.orderOfServiceItem.deleteMany({ where: { orderId: id } });
        }
        return tx.orderOfService.update({
          where: { id },
          data: {
            ...(title !== undefined ? { title: String(title) } : {}),
            ...(serviceDate !== undefined ? { serviceDate: new Date(serviceDate) } : {}),
            ...(serviceTime !== undefined ? { serviceTime: serviceTime || null } : {}),
            ...(worshipType !== undefined ? { worshipType: worshipType || null } : {}),
            ...(status !== undefined ? { status: status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT' } : {}),
            ...(Array.isArray(items)
              ? {
                  items: {
                    create: items.map((it: any, idx: number) => ({
                      sortOrder: idx + 1,
                      itemType: String(it.itemType || 'PROGRAMME'),
                      title: String(it.title || ''),
                      assignedPerson: it.assignedPerson || null,
                      bibleReference: it.bibleReference || null,
                      songInfo: it.songInfo || null,
                      notes: it.notes || null,
                    })),
                  },
                }
              : {}),
          },
          include: { items: { orderBy: { sortOrder: 'asc' } } },
        });
      });
      res.json({ order });
    } catch {
      res.status(500).json({ message: 'Failed to update Order of Service.' });
    }
  }
);

// Admin: Delete Order of Service
router.delete(
  '/order-of-service/:id',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.orderOfService.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ message: 'Order of Service not found.' });
        return;
      }
      if (authChurchId && existing.churchId !== authChurchId) {
        res.status(403).json({ message: 'Forbidden: cross-church access denied.' });
        return;
      }
      await prisma.orderOfService.delete({ where: { id } });
      res.json({ message: 'Order of Service deleted.' });
    } catch {
      res.status(500).json({ message: 'Failed to delete Order of Service.' });
    }
  }
);

// Super Admin: List all churches across India with search & filters
router.get(
  '/super-admin/churches',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { search, registrationStatus, operationalStatus } = req.query as Record<string, string | undefined>;
      const where: Record<string, unknown> = {};
      if (registrationStatus && ['PENDING', 'APPROVED', 'REJECTED'].includes(registrationStatus)) {
        where.registrationStatus = registrationStatus;
      }
      if (operationalStatus === 'ACTIVE') where.isActive = true;
      if (operationalStatus === 'SUSPENDED') where.isActive = false;
      if (search?.trim()) {
        const q = search.trim();
        where.OR = [
          { churchCode: { contains: q } },
          { name: { contains: q } },
        ];
      }
      const churches = await prisma.church.findMany({ where, orderBy: { id: 'asc' } });
      res.json({ churches });
    } catch {
      res.status(500).json({ message: 'Failed to load churches.' });
    }
  }
);

// Super Admin: Concurrency-safe Church registration with atomic retry on P2002
router.post(
  '/super-admin/churches',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { name, denomination, state, district, city, address, logoUrl, pastorName, pastorPhone } =
        req.body;
      if (!name || !state || !district || !city) {
        res.status(400).json({ message: 'Name, state, district, and city are required.' });
        return;
      }

      for (let attempt = 0; attempt < 5; attempt++) {
        const last = await prisma.church.findFirst({
          orderBy: { id: 'desc' },
          select: { id: true },
        });
        const nextNum = (last?.id ?? 0) + 1 + attempt;
        const churchCode = `CH${String(nextNum).padStart(3, '0')}`;
        try {
          const adminUsername = req.body.adminUsername
            ? String(req.body.adminUsername).trim()
            : `admin_${churchCode.toLowerCase()}`;
          const adminPhone = req.body.adminPhone
            ? String(req.body.adminPhone).trim()
            : `+910000${String(nextNum).padStart(6, '0')}`;
          const tempPassword = crypto.randomBytes(4).toString('hex').toUpperCase() + 'a1';
          const passwordHash = await bcrypt.hash(tempPassword, 10);

          const duplicateChurch = await prisma.church.findFirst({
            where: {
              name: String(name).trim(),
              state: String(state).trim(),
              district: String(district).trim(),
              city: String(city).trim(),
            },
            select: { id: true, churchCode: true },
          });
          if (duplicateChurch) {
            res.status(409).json({
              error: `Church "${String(name).trim()}" in ${String(city).trim()} is already registered (${duplicateChurch.churchCode}).`,
            });
            return;
          }

          const result = await prisma.$transaction(async (tx) => {
            const church = await tx.church.create({
              data: {
                churchCode,
                name: String(name).trim(),
                denomination: denomination || null,
                state: String(state).trim(),
                district: String(district).trim(),
                city: String(city).trim(),
                address: address || null,
                logoUrl: logoUrl || null,
                pastorName: pastorName || null,
                pastorPhone: pastorPhone || null,
                registrationStatus: req.body.registrationStatus === 'PENDING' ? 'PENDING' : 'APPROVED',
                isActive: req.body.registrationStatus === 'PENDING' ? false : true,
              },
            });

            const role = await tx.userRole.findUnique({ where: { name: 'CHURCH_ADMIN' } });
            if (!role) throw new Error('CHURCH_ADMIN role not found');

            const adminUser = await tx.user.create({
              data: {
                phone: adminPhone,
                fullName: adminUsername,
                roleId: role.id,
                passwordHash,
                mustChangePassword: true,
                isVerified: true,
                isActive: true,
              },
            });

            await tx.memberChurch.create({
              data: {
                userId: adminUser.id,
                churchId: church.id,
                membershipType: 'PRIMARY',
                approvalStatus: 'APPROVED',
                isActive: true,
              },
            });

            const updatedChurch = await tx.church.update({
              where: { id: church.id },
              data: { adminUserId: adminUser.id },
            });

            return { church: updatedChurch, adminUser };
          });

          res.status(201).json({
            church: result.church,
            adminPortalUrl: `/admin/${result.church.churchCode.toLowerCase()}`,
            adminProvisioning: {
              username: result.adminUser.fullName,
              tempPassword,
              emailSent: false,
              note: 'Email delivery is not configured; share these credentials securely with the Church Admin.',
            },
          });
          return;
        } catch (err: any) {
          if (err?.code === 'P2002' && attempt < 4) continue;
          throw err;
        }
      }
    } catch {
      res.status(500).json({ message: 'Failed to register church.' });
    }
  }
);

// Super Admin: Activate or deactivate a church
router.patch(
  '/super-admin/churches/:id/archive',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const church = await prisma.church.update({
        where: { id },
        data: { isActive: false },
      });
      res.json({ archived: true, church });
    } catch {
      res.status(500).json({ message: 'Failed to archive church.' });
    }
  }
);
router.patch(
  '/super-admin/churches/:id/status',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const isActive = Boolean(req.body.isActive);
      const church = await prisma.church.update({
        where: { id },
        data: { isActive },
      });
      res.json({ church });
    } catch {
      res.status(500).json({ message: 'Failed to update church status.' });
    }
  }
);

// Super Admin: Edit church details
router.put(
  '/super-admin/churches/:id',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ message: 'Invalid church ID.' });
        return;
      }
      const { name, state, district, city, address, pastorName, pastorPhone, denomination, logoUrl } = req.body as Record<string, string | undefined>;
      if (name !== undefined && !String(name).trim()) {
        res.status(400).json({ message: 'Church name cannot be empty.' });
        return;
      }
      const church = await prisma.church.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name: String(name).trim() } : {}),
          ...(state !== undefined ? { state: String(state).trim() } : {}),
          ...(district !== undefined ? { district: String(district).trim() } : {}),
          ...(city !== undefined ? { city: String(city).trim() } : {}),
          ...(address !== undefined ? { address: address ? String(address).trim() : null } : {}),
          ...(pastorName !== undefined ? { pastorName: pastorName ? String(pastorName).trim() : null } : {}),
          ...(pastorPhone !== undefined ? { pastorPhone: pastorPhone ? String(pastorPhone).trim() : null } : {}),
          ...(denomination !== undefined ? { denomination: denomination ? String(denomination).trim() : null } : {}),
          ...(logoUrl !== undefined ? { logoUrl: logoUrl ? String(logoUrl).trim() : null } : {}),
        },
      });
      res.json({ church });
    } catch {
      res.status(500).json({ message: 'Failed to update church details.' });
    }
  }
);

// Super Admin: Approve pending church registration
router.patch(
  '/super-admin/churches/:id/approve',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ message: 'Invalid church ID.' });
        return;
      }
      const church = await prisma.church.update({
        where: { id },
        data: {
          registrationStatus: 'APPROVED',
          isActive: true,
          approvedAt: new Date(),
          approvedBy: req.user!.userId,
          rejectionReason: null,
        },
      });
      res.json({ church });
    } catch {
      res.status(500).json({ message: 'Failed to approve church.' });
    }
  }
);

// Super Admin: Reject pending church registration
router.patch(
  '/super-admin/churches/:id/reject',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const reason = String(req.body.reason || '').trim();
      if (!Number.isInteger(id) || id <= 0 || !reason) {
        res.status(400).json({ message: 'Valid church ID and rejection reason are required.' });
        return;
      }
      const church = await prisma.church.update({
        where: { id },
        data: {
          registrationStatus: 'REJECTED',
          isActive: false,
          rejectionReason: reason,
        },
      });
      res.json({ church });
    } catch {
      res.status(500).json({ message: 'Failed to reject church.' });
    }
  }
);

// Super Admin: List assigned Church Admins for a church
router.get(
  '/super-admin/churches/:id/admins',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.params.id);
      const assignments = await prisma.memberChurch.findMany({ where: { churchId } });
      const userIds = assignments.map((a) => a.userId);
      const admins = userIds.length
        ? await prisma.user.findMany({
            where: { id: { in: userIds }, role: { name: 'CHURCH_ADMIN' } },
            select: { id: true, fullName: true, phone: true, isActive: true },
          })
        : [];
      res.json({ admins });
    } catch {
      res.status(500).json({ message: 'Failed to load church admins.' });
    }
  }
);

// Super Admin: Assign an eligible CHURCH_ADMIN user to a church
router.post(
  '/super-admin/churches/:id/admins',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.params.id);
      const userId = Number(req.body.userId);
      if (!Number.isInteger(churchId) || !Number.isInteger(userId) || userId <= 0) {
        res.status(400).json({ message: 'Valid churchId and userId are required.' });
        return;
      }
      const user = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
      if (!user || user.role.name !== 'CHURCH_ADMIN' || !user.isActive) {
        res.status(400).json({ message: 'User must be an active CHURCH_ADMIN.' });
        return;
      }
      const existing = await prisma.memberChurch.findUnique({
        where: { userId_churchId: { userId, churchId } },
      });
      if (existing) {
        res.status(409).json({ message: 'Admin is already assigned to this church.' });
        return;
      }
      const assignment = await prisma.memberChurch.create({
        data: { userId, churchId, membershipType: 'SECONDARY', approvalStatus: 'APPROVED' },
      });
      res.status(201).json({ assignment });
    } catch {
      res.status(500).json({ message: 'Failed to assign church admin.' });
    }
  }
);

// Super Admin: Revoke Church Admin assignment for a church
router.delete(
  '/super-admin/churches/:id/admins/:userId',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.params.id);
      const userId = Number(req.params.userId);
      await prisma.memberChurch.delete({
        where: { userId_churchId: { userId, churchId } },
      });
      res.json({ success: true });
    } catch {
      res.status(404).json({ message: 'Admin assignment not found.' });
    }
  }
);

// Super Admin: Reset Church Admin temporary password
router.post(
  '/super-admin/churches/:id/admins/:userId/reset-password',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.params.id);
      const userId = Number(req.params.userId);
      if (!churchId || !userId) {
        return res.status(400).json({ message: 'Valid churchId and userId are required.' });
      }

      const assignment = await prisma.memberChurch.findUnique({
        where: { userId_churchId: { userId, churchId } },
      });
      if (!assignment) {
        return res.status(404).json({ message: 'Admin assignment not found for this church.' });
      }
      const [user, church] = await Promise.all([
        prisma.user.findUnique({ where: { id: userId } }),
        prisma.church.findUnique({ where: { id: churchId } }),
      ]);
      if (!user || !church) {
        return res.status(404).json({ message: 'User or church not found.' });
      }

      const bcrypt = await import('bcryptjs');
      const crypto = await import('crypto');
      const tempPassword = crypto.randomBytes(4).toString('hex').toUpperCase() + 'a1';
      const passwordHash = await bcrypt.default.hash(tempPassword, 10);

      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: true },
      });

      res.json({
        message: 'Temporary password reset successfully.',
        username: user.fullName,
        tempPassword,
        adminUrl: `/admin/${church.churchCode.toLowerCase()}`,
      });
    } catch (err) {
      console.error('reset-password error:', err);
      res.status(500).json({ message: 'Failed to reset admin password.' });
    }
  }
);

// Super Admin: Atomically reassign a Church's single active Church Admin
router.post(
  '/:id/reassign-admin',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.params.id);
      const { adminUsername, adminPassword, adminPhone } = req.body as {
        adminUsername?: string;
        adminPassword?: string;
        adminPhone?: string;
      };

      if (!churchId || Number.isNaN(churchId)) {
        res.status(400).json({ error: 'Valid church ID is required.' });
        return;
      }
      if (!adminUsername?.trim() || !adminPassword || adminPassword.length < 8) {
        res.status(400).json({ error: 'adminUsername and adminPassword (>= 8 chars) are required.' });
        return;
      }

      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash(adminPassword, 10);

      const result = await prisma.$transaction(async (tx) => {
        const church = await tx.church.findUnique({ where: { id: churchId } });
        if (!church) throw new Error('CHURCH_NOT_FOUND');

        if (church.adminUserId) {
          await tx.memberChurch.updateMany({
            where: { userId: church.adminUserId, churchId: church.id },
            data: { isActive: false },
          });
        }

        const role = await tx.userRole.findUnique({ where: { name: 'CHURCH_ADMIN' } });
        if (!role) throw new Error('CHURCH_ADMIN role not found');

        const newAdmin = await tx.user.create({
          data: {
            phone: adminPhone?.trim() || `admin_${church.churchCode.toLowerCase()}_${Date.now()}`,
            fullName: adminUsername.trim(),
            roleId: role.id,
            passwordHash,
            mustChangePassword: true,
            isVerified: true,
            isActive: true,
          },
        });

        await tx.memberChurch.create({
          data: {
            userId: newAdmin.id,
            churchId: church.id,
            membershipType: 'PRIMARY',
            approvalStatus: 'APPROVED',
            isActive: true,
          },
        });

        const updatedChurch = await tx.church.update({
          where: { id: church.id },
          data: { adminUserId: newAdmin.id },
        });

        return { church: updatedChurch, adminUserId: newAdmin.id };
      });

      res.json({ message: 'Church Admin reassigned.', church: result.church, adminUserId: result.adminUserId });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'CHURCH_NOT_FOUND') {
        res.status(404).json({ error: 'Church not found.' });
        return;
      }
      console.error('reassign-admin error:', err);
      res.status(500).json({ error: 'Failed to reassign Church Admin.' });
    }
  }
);

// Resolve a church by subdomain or hostname (e.g. mudalur.localhost, ch001.localhost, ch001)
router.get('/resolve-host/:host', async (req: Request, res: Response) => {
  try {
    const rawHost = String(req.params.host || '').split(':')[0].trim().toLowerCase();
    const subdomain = rawHost.split('.')[0] || rawHost;
    if (!subdomain) {
      res.status(400).json({ error: 'Host is required.' });
      return;
    }

    const church = await prisma.church.findFirst({
      where: {
        isActive: true,
        registrationStatus: 'APPROVED',
        OR: [
          { churchCode: subdomain.toUpperCase() },
          { city: subdomain },
        ],
      },
      select: {
        id: true,
        churchCode: true,
        name: true,
        denomination: true,
        city: true,
        district: true,
        state: true,
        logoUrl: true,
      },
    });

    if (!church) {
      res.status(404).json({ error: 'No active church found for this hostname.' });
      return;
    }

    res.json({ church });
  } catch (err) {
    console.error('resolve-host error:', err);
    res.status(500).json({ error: 'Failed to resolve church host.' });
  }
});

/**
 * Church logo upload (local disk storage + MySQL path).
 *
 * Authorization is intentionally stricter than enforceTenantScope:
 * - The client must send an explicit churchId (the admin's selected active church).
 * - SUPER_ADMIN may manage any existing church's logo.
 * - CHURCH_ADMIN may manage a logo only when they are the church's assigned admin
 *   (Church.adminUserId) AND still hold an active, approved membership there.
 *   Ordinary approved membership in another church never grants this permission.
 */
router.post(
  '/churches/logo',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { churchId?: unknown; imageDataUrl?: unknown };
      const churchId = Number(body.churchId);
      if (!Number.isInteger(churchId) || churchId <= 0) {
        res.status(400).json({ error: 'An explicit active church ID is required.' });
        return;
      }

      const church = await prisma.church.findUnique({
        where: { id: churchId },
        select: { id: true, isActive: true, adminUserId: true, logoUrl: true },
      });

      const user = req.user!;
      if (user.role === 'SUPER_ADMIN') {
        if (!church) {
          res.status(404).json({ error: 'Church not found.' });
          return;
        }
      } else {
        const isAssignedAdmin = Boolean(church && church.isActive && church.adminUserId === user.userId);
        const adminMembership = isAssignedAdmin
          ? await prisma.memberChurch.findFirst({
              where: { userId: user.userId, churchId, approvalStatus: 'APPROVED', isActive: true },
              select: { id: true },
            })
          : null;
        if (!church || !isAssignedAdmin || !adminMembership) {
          res.status(403).json({ error: 'You are not authorized to manage the logo for this church.' });
          return;
        }
      }

      let image: ValidatedLogo;
      try {
        image = decodeLogoDataUrl(body.imageDataUrl);
      } catch (validationErr) {
        if (validationErr instanceof LogoValidationError) {
          res.status(400).json({ error: validationErr.message });
          return;
        }
        throw validationErr;
      }

      const previousLogoUrl = church.logoUrl;
      const saved = saveChurchLogo(churchId, image);

      let updatedCount = 0;
      try {
        // Conditional update: only succeeds if the logo has not changed since we read it,
        // so concurrent uploads cannot orphan each other's files.
        const result = await prisma.church.updateMany({
          where: { id: churchId, logoUrl: previousLogoUrl },
          data: { logoUrl: saved.relativeUrl },
        });
        updatedCount = result.count;
      } catch (dbErr) {
        deleteChurchLogoFile(saved.relativeUrl, churchId);
        throw dbErr;
      }

      if (updatedCount !== 1) {
        deleteChurchLogoFile(saved.relativeUrl, churchId);
        res.status(409).json({ error: 'The church logo was changed by another request. Please try again.' });
        return;
      }

      if (previousLogoUrl && previousLogoUrl !== saved.relativeUrl) {
        deleteChurchLogoFile(previousLogoUrl, churchId);
      }

      const updated = await prisma.church.findUnique({
        where: { id: churchId },
        select: { id: true, churchCode: true, name: true, logoUrl: true },
      });

      res.json({ logoUrl: saved.relativeUrl, church: updated });
    } catch (err) {
      console.error('upload church logo error:', err);
      res.status(500).json({ error: 'Failed to save church logo.' });
    }
  }
);

export default router;
