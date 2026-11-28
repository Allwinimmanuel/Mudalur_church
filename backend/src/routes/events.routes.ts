import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { generateLiturgicalObservances } from '../utils/liturgicalCalendar';

const router = Router();

// Public: published events only
router.get('/events', async (req: Request, res: Response) => {
  try {
    const { category, categoryGroup, status, search } = req.query as Record<string, string>;
    const where: Record<string, unknown> = { isPublished: true };
    if (category) where.category = category;
    if (categoryGroup) where.categoryGroup = categoryGroup;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { venue: { contains: search } },
      ];
    }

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

// Admin / Coordinator: all events (including drafts & unpublished)
router.get(
  '/events/admin/all',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const { categoryGroup, status, search } = req.query as Record<string, string>;
      const where: Record<string, unknown> = {};
      if (categoryGroup) where.categoryGroup = categoryGroup;
      if (status) where.status = status;
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { venue: { contains: search } },
        ];
      }
      const events = await prisma.event.findMany({
        where,
        orderBy: { startDate: 'desc' },
      });
      res.json(events);
    } catch (err) {
      console.error('admin get events error:', err);
      res.status(500).json({ error: 'Failed to fetch events' });
    }
  }
);

// Public: single published event detail
router.get('/events/:id', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }
    const event = await prisma.event.findFirst({
      where: { id, isPublished: true },
    });
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.json(event);
  } catch (err) {
    console.error('get event detail error:', err);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
});

router.post(
  '/events',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      if (!b.name?.trim() || !b.startDate || Number.isNaN(new Date(b.startDate).getTime())) {
        res.status(400).json({ error: 'Valid event name and startDate are required.' });
        return;
      }
      const event = await prisma.event.create({
        data: {
          name: b.name.trim(),
          description: b.description || null,
          startDate: new Date(b.startDate),
          endDate: b.endDate ? new Date(b.endDate) : null,
          time: b.time || null,
          venue: b.venue || null,
          imageUrl: b.imageUrl || null,
          posterUrl: b.posterUrl || null,
          mapUrl: b.mapUrl || null,
          latitude: b.latitude ? Number(b.latitude) : null,
          longitude: b.longitude ? Number(b.longitude) : null,
          category: b.category || b.categoryGroup || 'Special Church Events',
          categoryGroup: b.categoryGroup || b.category || 'Special Church Events',
          responsiblePerson: b.responsiblePerson || null,
          requiresReg: Boolean(b.requiresReg),
          isPublished: b.isPublished !== undefined ? Boolean(b.isPublished) : true,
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
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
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
          imageUrl: b.imageUrl,
          posterUrl: b.posterUrl,
          mapUrl: b.mapUrl,
          latitude: b.latitude !== undefined ? Number(b.latitude) : undefined,
          longitude: b.longitude !== undefined ? Number(b.longitude) : undefined,
          category: b.category,
          categoryGroup: b.categoryGroup,
          responsiblePerson: b.responsiblePerson,
          requiresReg: b.requiresReg !== undefined ? Boolean(b.requiresReg) : undefined,
          isPublished: b.isPublished !== undefined ? Boolean(b.isPublished) : undefined,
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

router.patch(
  '/events/:id/publish',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const event = await prisma.event.update({
        where: { id: Number(req.params.id) },
        data: { isPublished: Boolean(req.body.isPublished) },
      });
      res.json(event);
    } catch (err) {
      console.error('publish event error:', err);
      res.status(500).json({ error: 'Failed to update publish status' });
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

// Public: published festivals only
router.get('/festivals', async (_req: Request, res: Response) => {
  try {
    const festivals = await prisma.festival.findMany({
      where: { isPublished: true },
      orderBy: { startDate: 'asc' },
    });
    res.json(festivals);
  } catch (err) {
    console.error('get festivals error:', err);
    res.status(500).json({ error: 'Failed to fetch festivals' });
  }
});

// Admin only: all festivals (drafts + published)
router.get(
  '/festivals/admin/all',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { categoryGroup, year } = req.query as Record<string, string>;
      const where: Record<string, unknown> = {};
      if (categoryGroup) where.categoryGroup = categoryGroup;
      if (year && !Number.isNaN(Number(year))) where.calendarYear = Number(year);

      const festivals = await prisma.festival.findMany({
        where,
        orderBy: { startDate: 'asc' },
      });
      res.json(festivals);
    } catch (err) {
      console.error('admin get festivals error:', err);
      res.status(500).json({ error: 'Failed to fetch festivals' });
    }
  }
);

// Admin only: generate yearly liturgical festival drafts (never auto-published)
router.post(
  '/festivals/generate-drafts',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const year = Number(req.body?.year);
      if (Number.isNaN(year) || year < 1900 || year > 2100) {
        res.status(400).json({ error: 'Valid calendar year (1900-2100) is required.' });
        return;
      }

      const observances = generateLiturgicalObservances(year);
      let createdCount = 0;
      let skippedCount = 0;

      await prisma.$transaction(async (tx) => {
        for (const obs of observances) {
          const existing = await tx.festival.findUnique({
            where: {
              observanceKey_calendarYear: {
                observanceKey: obs.observanceKey,
                calendarYear: obs.calendarYear,
              },
            },
          });

          if (existing) {
            skippedCount++;
            continue;
          }

          await tx.festival.create({
            data: {
              name: obs.name,
              description: obs.description,
              startDate: obs.startDate,
              categoryGroup: obs.categoryGroup,
              bibleReference: obs.bibleReference,
              observanceKey: obs.observanceKey,
              calendarYear: obs.calendarYear,
              isCalculated: obs.isCalculated,
              isPublished: false,
              status: 'UPCOMING',
            },
          });
          createdCount++;
        }

        await tx.activityLog.create({
          data: {
            userId: req.user?.userId ?? null,
            action: 'FESTIVAL_DRAFT_GENERATION',
            entity: 'Festival',
            entityId: String(year),
            details: JSON.stringify({ year, createdCount, skippedCount, status: 'SUCCESS' }),
            ipAddress: req.ip ?? null,
          },
        });
      });

      res.json({ year, createdCount, skippedCount });
    } catch (err) {
      console.error('generate-drafts error:', err);
      res.status(500).json({ error: 'Failed to generate festival drafts' });
    }
  }
);

// Admin only: festival generation history
router.get(
  '/festivals/generation-history',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const logs = await prisma.activityLog.findMany({
        where: { action: 'FESTIVAL_DRAFT_GENERATION' },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      res.json(logs);
    } catch (err) {
      console.error('generation-history error:', err);
      res.status(500).json({ error: 'Failed to fetch generation history' });
    }
  }
);

// Admin only: publish / unpublish festival
router.patch(
  '/festivals/:id/publish',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) {
        res.status(400).json({ error: 'Invalid festival ID' });
        return;
      }
      const festival = await prisma.festival.update({
        where: { id },
        data: { isPublished: Boolean(req.body.isPublished) },
      });
      res.json(festival);
    } catch (err) {
      console.error('publish festival error:', err);
      res.status(500).json({ error: 'Failed to update festival publish status' });
    }
  }
);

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
