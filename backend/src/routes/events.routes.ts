import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// Events
router.get('/events', async (req: Request, res: Response) => {
  try {
    const { category, status } = req.query as Record<string, string>;
    const where: Record<string, unknown> = {};
    if (category) where.category = category;
    if (status) where.status = status;

    const events = await prisma.event.findMany({
      where,
      orderBy: { startDate: 'asc' },
    });
    res.json(events);
  } catch (err) {
    console.error('get events error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

router.post(
  '/events',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      const event = await prisma.event.create({
        data: {
          name: b.name,
          description: b.description,
          startDate: new Date(b.startDate),
          endDate: b.endDate ? new Date(b.endDate) : null,
          time: b.time,
          venue: b.venue,
          imageUrl: b.imageUrl,
          category: b.category || 'Special',
          responsiblePerson: b.responsiblePerson,
          requiresReg: Boolean(b.requiresReg),
          status: b.status || 'UPCOMING',
        },
      });
      res.status(201).json(event);
    } catch (err) {
      console.error('create event error:', err);
      res.status(500).json({ error: 'Failed to create event' });
    }
  }
);

router.put(
  '/events/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      const event = await prisma.event.update({
        where: { id: Number(req.params.id) },
        data: {
          name: b.name,
          description: b.description,
          startDate: b.startDate ? new Date(b.startDate) : undefined,
          endDate: b.endDate ? new Date(b.endDate) : undefined,
          time: b.time,
          venue: b.venue,
          category: b.category,
          status: b.status,
        },
      });
      res.json(event);
    } catch (err) {
      console.error('update event error:', err);
      res.status(500).json({ error: 'Failed to update event' });
    }
  }
);

router.delete(
  '/events/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      await prisma.event.delete({ where: { id: Number(req.params.id) } });
      res.json({ message: 'Event deleted' });
    } catch (err) {
      console.error('delete event error:', err);
      res.status(500).json({ error: 'Failed to delete event' });
    }
  }
);

router.post('/events/:id/register', async (req: Request, res: Response) => {
  try {
    const eventId = Number(req.params.id);
    const { guestName, phone, memberId, notes } = req.body;
    if (!phone) {
      res.status(400).json({ error: 'Phone number is required' });
      return;
    }
    const reg = await prisma.eventRegistration.create({
      data: {
        eventId,
        memberId: memberId ? Number(memberId) : null,
        guestName,
        phone,
        notes,
      },
    });
    res.status(201).json(reg);
  } catch (err) {
    console.error('event registration error:', err);
    res.status(500).json({ error: 'Failed to register for event' });
  }
});

// Festivals (dynamic & editable from admin dashboard)
router.get('/festivals', async (_req: Request, res: Response) => {
  try {
    const festivals = await prisma.festival.findMany({ orderBy: { startDate: 'asc' } });
    res.json(festivals);
  } catch (err) {
    console.error('get festivals error:', err);
    res.status(500).json({ error: 'Failed to fetch festivals' });
  }
});

router.post(
  '/festivals',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      const festival = await prisma.festival.create({
        data: {
          name: b.name,
          description: b.description,
          startDate: new Date(b.startDate),
          endDate: b.endDate ? new Date(b.endDate) : null,
          time: b.time,
          venue: b.venue,
          posterUrl: b.posterUrl,
          responsiblePerson: b.responsiblePerson,
          status: b.status || 'UPCOMING',
        },
      });
      res.status(201).json(festival);
    } catch (err) {
      console.error('create festival error:', err);
      res.status(500).json({ error: 'Failed to create festival' });
    }
  }
);

router.put(
  '/festivals/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      const festival = await prisma.festival.update({
        where: { id: Number(req.params.id) },
        data: {
          name: b.name,
          description: b.description,
          startDate: b.startDate ? new Date(b.startDate) : undefined,
          endDate: b.endDate ? new Date(b.endDate) : undefined,
          time: b.time,
          venue: b.venue,
          status: b.status,
        },
      });
      res.json(festival);
    } catch (err) {
      console.error('update festival error:', err);
      res.status(500).json({ error: 'Failed to update festival' });
    }
  }
);

// Worship Schedules
router.get('/worship-schedules', async (_req: Request, res: Response) => {
  try {
    const schedules = await prisma.worshipSchedule.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
    });
    res.json(schedules);
  } catch (err) {
    console.error('get worship schedules error:', err);
    res.status(500).json({ error: 'Failed to fetch worship schedules' });
  }
});

router.post(
  '/worship-schedules',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      const schedule = await prisma.worshipSchedule.create({
        data: {
          title: b.title,
          dayOfWeek: b.dayOfWeek,
          time: b.time,
          location: b.location,
          description: b.description,
          isSpecial: Boolean(b.isSpecial),
        },
      });
      res.status(201).json(schedule);
    } catch (err) {
      console.error('create worship schedule error:', err);
      res.status(500).json({ error: 'Failed to create worship schedule' });
    }
  }
);

export default router;
