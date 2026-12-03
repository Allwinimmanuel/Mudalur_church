import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { requireApprovedMembership } from '../middleware/churchAuth';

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

// Admin: List pending membership requests
router.get(
  '/admin/memberships/pending',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const churchId = req.query.churchId ? Number(req.query.churchId) : undefined;
      const memberships = await prisma.memberChurch.findMany({
        where: {
          approvalStatus: 'PENDING',
          ...(churchId ? { churchId } : {}),
        },
        include: { church: true },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ memberships });
    } catch {
      res.status(500).json({ message: 'Failed to load pending memberships.' });
    }
  }
);

// Admin: Approve membership
router.patch(
  '/admin/memberships/:id/approve',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const membership = await prisma.memberChurch.update({
        where: { id },
        data: { approvalStatus: 'APPROVED', isActive: true },
        include: { church: true },
      });
      res.json({ membership, message: 'Membership approved.' });
    } catch {
      res.status(500).json({ message: 'Failed to approve membership.' });
    }
  }
);

// Admin: Reject membership
router.patch(
  '/admin/memberships/:id/reject',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const membership = await prisma.memberChurch.update({
        where: { id },
        data: { approvalStatus: 'REJECTED', isActive: false },
        include: { church: true },
      });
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
      const orders = await prisma.orderOfService.findMany({
        where: { churchId, status: 'PUBLISHED' },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { serviceDate: 'desc' },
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const churchId = Number(req.query.churchId) || 1;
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const { churchId, title, serviceDate, serviceTime, worshipType, status, items } = req.body;
      const order = await prisma.orderOfService.create({
        data: {
          churchId: Number(churchId) || 1,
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      await prisma.orderOfService.delete({ where: { id } });
      res.json({ message: 'Order of Service deleted.' });
    } catch {
      res.status(500).json({ message: 'Failed to delete Order of Service.' });
    }
  }
);

// Super Admin: List all churches across India
router.get(
  '/super-admin/churches',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const churches = await prisma.church.findMany({ orderBy: { id: 'asc' } });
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
          const church = await prisma.church.create({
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
            },
          });
          res.status(201).json({ church });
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

export default router;
