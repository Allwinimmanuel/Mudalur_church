import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { logActivity } from '../utils/audit';

const router = Router();

// Public: get approved church media (filtered optionally by category)
router.get('/church-media', async (req: Request, res: Response) => {
  try {
    const { category } = req.query as { category?: string };
    const where: Record<string, unknown> = { approvalStatus: 'APPROVED' };
    if (category) where.imageCategory = category;

    const media = await prisma.churchMedia.findMany({
      where,
      orderBy: { uploadDate: 'desc' },
    });
    res.json(media);
  } catch (err) {
    console.error('get church-media error:', err);
    res.status(500).json({ error: 'Failed to fetch church media' });
  }
});

router.post(
  '/church-media',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { imageTitle, imageCategory, imageUrl, description, source, photographer, license, approvalStatus } =
        req.body;
      if (!imageTitle || !imageCategory || !imageUrl || !source || !license) {
        res.status(400).json({ error: 'Title, category, URL, source, and license are required' });
        return;
      }

      const item = await prisma.churchMedia.create({
        data: {
          imageTitle,
          imageCategory,
          imageUrl,
          description,
          source,
          photographer,
          license,
          approvalStatus: approvalStatus || 'APPROVED',
          uploadedById: req.user!.userId,
          approvedById: approvalStatus === 'APPROVED' ? req.user!.userId : null,
        },
      });

      await logActivity({
        userId: req.user!.userId,
        action: 'CREATE_CHURCH_MEDIA',
        entity: 'ChurchMedia',
        entityId: item.id,
      });

      res.status(201).json(item);
    } catch (err) {
      console.error('create church-media error:', err);
      res.status(500).json({ error: 'Failed to create church media' });
    }
  }
);

router.put(
  '/church-media/:id/approve',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { approvalStatus } = req.body;
      const updated = await prisma.churchMedia.update({
        where: { id },
        data: {
          approvalStatus: approvalStatus || 'APPROVED',
          approvedById: req.user!.userId,
        },
      });
      res.json(updated);
    } catch (err) {
      console.error('approve church-media error:', err);
      res.status(500).json({ error: 'Failed to update approval status' });
    }
  }
);

router.delete(
  '/church-media/:id',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      await prisma.churchMedia.delete({ where: { id } });
      res.json({ message: 'Church media deleted' });
    } catch (err) {
      console.error('delete church-media error:', err);
      res.status(500).json({ error: 'Failed to delete church media' });
    }
  }
);

// Authenticated: approved gallery items scoped to authorized church
router.get('/gallery', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const { category, year } = req.query as { category?: string; year?: string };
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    const where: Record<string, unknown> = { status: 'APPROVED' };
    if (category) where.category = category;
    if (year) where.albumYear = Number(year);
    if (authChurchId) where.churchId = authChurchId;

    const items = await prisma.gallery.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    res.json(items);
  } catch (err) {
    console.error('get gallery error:', err);
    res.status(500).json({ error: 'Failed to fetch gallery' });
  }
});

router.post(
  '/gallery',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { title, description, category, albumYear, eventDate, imageUrl, status } = req.body;
      if (!title || !category || !imageUrl) {
        res.status(400).json({ error: 'title, category, and imageUrl are required.' });
        return;
      }
      const item = await prisma.gallery.create({
        data: {
          churchId: authChurchId ?? null,
          title,
          description,
          category,
          albumYear: albumYear ? Number(albumYear) : new Date().getFullYear(),
          eventDate: eventDate ? new Date(eventDate) : null,
          imageUrl,
          status: status || 'APPROVED',
        },
      });
      res.status(201).json(item);
    } catch (err) {
      console.error('create gallery error:', err);
      res.status(500).json({ error: 'Failed to add gallery photo' });
    }
  }
);

router.delete(
  '/gallery/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.gallery.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Gallery photo not found' });
        return;
      }
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      await prisma.gallery.delete({ where: { id } });
      res.json({ message: 'Gallery photo deleted' });
    } catch (err) {
      console.error('delete gallery error:', err);
      res.status(500).json({ error: 'Failed to delete gallery photo' });
    }
  }
);

export default router;
