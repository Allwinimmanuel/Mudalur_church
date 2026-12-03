import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';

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
  } catch (err) {
    res.status(500).json({ message: 'Failed to look up church.' });
  }
});

// Member: Get authenticated member's Primary & Secondary church memberships
router.get('/churches/my-memberships', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const memberships = await prisma.memberChurch.findMany({
      where: { userId, isActive: true },
      include: { church: true },
      orderBy: [{ membershipType: 'asc' }, { createdAt: 'asc' }],
    });
    res.json({ memberships });
  } catch {
    res.status(500).json({ message: 'Failed to load church memberships.' });
  }
});

// Member: Join a church as PRIMARY or SECONDARY using Unique Church ID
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

// Public/Member: Get PUBLISHED Order of Service for a church
router.get('/order-of-service', async (req: Request, res: Response) => {
  try {
    const churchId = Number(req.query.churchId) || 1;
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
});

// Church Admin: Create & publish Order of Service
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

// Super Admin: List all churches across India
router.get(
  '/super-admin/churches',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const churches = await prisma.church.findMany({
        orderBy: { id: 'asc' },
      });
      res.json({ churches });
    } catch {
      res.status(500).json({ message: 'Failed to load churches.' });
    }
  }
);

// Super Admin: Register a new church with auto-generated unique Church ID (CH001, CH002...)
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
      const count = await prisma.church.count();
      const churchCode = `CH${String(count + 1).padStart(3, '0')}`;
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
