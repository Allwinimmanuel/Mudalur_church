import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// Public: list/search songs
router.get('/', async (req: Request, res: Response) => {
  try {
    const { search, language, categoryId } = req.query as Record<string, string>;
    const where: Record<string, unknown> = {};
    if (language) where.language = language;
    if (categoryId) where.categoryId = Number(categoryId);
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { songNumber: { contains: search } },
        { lyrics: { contains: search } },
      ];
    }

    const songs = await prisma.song.findMany({
      where,
      include: { category: true },
      orderBy: { uploadedDate: 'desc' },
    });
    res.json(songs);
  } catch (err) {
    console.error('get songs error:', err);
    res.status(500).json({ error: 'Failed to fetch songs' });
  }
});

router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const categories = await prisma.songCategory.findMany({ orderBy: { name: 'asc' } });
    res.json(categories);
  } catch (err) {
    console.error('get song categories error:', err);
    res.status(500).json({ error: 'Failed to fetch song categories' });
  }
});

router.post(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { songNumber, title, language, categoryId, lyrics, audioUrl } = req.body;
      const song = await prisma.song.create({
        data: {
          songNumber,
          title,
          language,
          categoryId: Number(categoryId),
          lyrics,
          audioUrl,
        },
        include: { category: true },
      });
      res.status(201).json(song);
    } catch (err) {
      console.error('create song error:', err);
      res.status(500).json({ error: 'Failed to create song' });
    }
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { songNumber, title, language, categoryId, lyrics, audioUrl } = req.body;
      const song = await prisma.song.update({
        where: { id },
        data: {
          songNumber,
          title,
          language,
          categoryId: categoryId ? Number(categoryId) : undefined,
          lyrics,
          audioUrl,
        },
      });
      res.json(song);
    } catch (err) {
      console.error('update song error:', err);
      res.status(500).json({ error: 'Failed to update song' });
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      await prisma.song.delete({ where: { id: Number(req.params.id) } });
      res.json({ message: 'Song deleted' });
    } catch (err) {
      console.error('delete song error:', err);
      res.status(500).json({ error: 'Failed to delete song' });
    }
  }
);

export default router;
