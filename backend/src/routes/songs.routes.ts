import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { logActivity } from '../utils/audit';

const router = Router();

function isValidMediaUrl(url?: string | null): boolean {
  if (!url || !url.trim()) return true;
  return /^https?:\/\//i.test(url.trim());
}

// Public: list/search published songs only
router.get('/', async (req: Request, res: Response) => {
  try {
    const { search, language, categoryId } = req.query as Record<string, string>;
    const where: Record<string, unknown> = { isPublished: true };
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

// Admin: all songs (including drafts)
router.get(
  '/admin/all',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    try {
      const songs = await prisma.song.findMany({
        include: { category: true },
        orderBy: { uploadedDate: 'desc' },
      });
      res.json(songs);
    } catch (err) {
      console.error('admin get songs error:', err);
      res.status(500).json({ error: 'Failed to fetch admin songs' });
    }
  }
);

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
  '/categories',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { name, description } = req.body as { name?: string; description?: string };
      if (!name?.trim()) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const cat = await prisma.songCategory.create({
        data: { name: name.trim(), description: description?.trim() || null },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'CREATE_SONG_CATEGORY',
        entity: 'SongCategory',
        entityId: String(cat.id),
        details: cat.name,
        ipAddress: req.ip,
      });
      res.status(201).json(cat);
    } catch (err) {
      console.error('create song category error:', err);
      res.status(500).json({ error: 'Failed to create song category' });
    }
  }
);

router.post(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { songNumber, title, language, categoryId, lyrics, audioUrl, pdfUrl, copyrightNotice, isPublished = true } = req.body;
      if (!title?.trim() || !language?.trim() || !lyrics?.trim() || !categoryId) {
        res.status(400).json({ error: 'title, language, categoryId, and lyrics are required.' });
        return;
      }
      if (!isValidMediaUrl(audioUrl) || !isValidMediaUrl(pdfUrl)) {
        res.status(400).json({ error: 'Media URLs must start with http:// or https://' });
        return;
      }
      const song = await prisma.song.create({
        data: {
          songNumber: songNumber?.trim() || null,
          title: title.trim(),
          language: language.trim(),
          categoryId: Number(categoryId),
          lyrics: lyrics.trim(),
          audioUrl: audioUrl?.trim() || null,
          pdfUrl: pdfUrl?.trim() || null,
          copyrightNotice: copyrightNotice?.trim() || null,
          isPublished: Boolean(isPublished),
        },
        include: { category: true },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'CREATE_SONG',
        entity: 'Song',
        entityId: String(song.id),
        details: song.title,
        ipAddress: req.ip,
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
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid song ID' });
        return;
      }
      const { songNumber, title, language, categoryId, lyrics, audioUrl, pdfUrl, copyrightNotice, isPublished } = req.body;
      if (!isValidMediaUrl(audioUrl) || !isValidMediaUrl(pdfUrl)) {
        res.status(400).json({ error: 'Media URLs must start with http:// or https://' });
        return;
      }
      const song = await prisma.song.update({
        where: { id },
        data: {
          ...(songNumber !== undefined ? { songNumber: songNumber?.trim() || null } : {}),
          ...(title !== undefined ? { title: String(title).trim() } : {}),
          ...(language !== undefined ? { language: String(language).trim() } : {}),
          ...(categoryId !== undefined ? { categoryId: Number(categoryId) } : {}),
          ...(lyrics !== undefined ? { lyrics: String(lyrics).trim() } : {}),
          ...(audioUrl !== undefined ? { audioUrl: audioUrl?.trim() || null } : {}),
          ...(pdfUrl !== undefined ? { pdfUrl: pdfUrl?.trim() || null } : {}),
          ...(copyrightNotice !== undefined ? { copyrightNotice: copyrightNotice?.trim() || null } : {}),
          ...(isPublished !== undefined ? { isPublished: Boolean(isPublished) } : {}),
        },
        include: { category: true },
      });
      await logActivity({
        userId: req.user?.userId,
        action: 'UPDATE_SONG',
        entity: 'Song',
        entityId: String(song.id),
        details: song.title,
        ipAddress: req.ip,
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
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid song ID' });
        return;
      }
      await prisma.song.delete({ where: { id } });
      await logActivity({
        userId: req.user?.userId,
        action: 'DELETE_SONG',
        entity: 'Song',
        entityId: String(id),
        ipAddress: req.ip,
      });
      res.json({ message: 'Song deleted' });
    } catch (err) {
      console.error('delete song error:', err);
      res.status(500).json({ error: 'Failed to delete song' });
    }
  }
);

// Admin: CSV/Excel bulk song import with preview & explicit confirmation
router.post(
  '/import',
  requireAuth,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { rows, preview = true, confirm = false } = req.body as {
        rows?: Array<{
          songNumber?: string;
          title?: string;
          language?: string;
          categoryName?: string;
          lyrics?: string;
          audioUrl?: string;
          pdfUrl?: string;
          copyrightNotice?: string;
          isPublished?: boolean;
        }>;
        preview?: boolean;
        confirm?: boolean;
      };
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: 'rows array is required.' });
        return;
      }
      if (!preview && confirm !== true) {
        res.status(400).json({ error: 'Explicit confirmation (confirm: true) is required to import songs.' });
        return;
      }

      const existingSongs = await prisma.song.findMany({ select: { title: true, songNumber: true } });
      const existingKeys = new Set(existingSongs.map((s) => `${(s.songNumber || '').toLowerCase()}::${s.title.toLowerCase()}`));

      let validCount = 0;
      let duplicateCount = 0;
      let invalidCount = 0;
      const toInsert: typeof rows = [];

      for (const r of rows) {
        if (!r.title?.trim() || !r.lyrics?.trim() || !r.language?.trim() || !isValidMediaUrl(r.audioUrl) || !isValidMediaUrl(r.pdfUrl)) {
          invalidCount++;
          continue;
        }
        const key = `${(r.songNumber || '').trim().toLowerCase()}::${r.title.trim().toLowerCase()}`;
        if (existingKeys.has(key)) {
          duplicateCount++;
          continue;
        }
        existingKeys.add(key);
        validCount++;
        toInsert.push(r);
      }

      if (preview) {
        res.json({ preview: true, total: rows.length, validCount, duplicateCount, invalidCount });
        return;
      }

      let createdCount = 0;
      for (const r of toInsert) {
        const cat = await prisma.songCategory.upsert({
          where: { name: (r.categoryName || 'Worship').trim() },
          update: {},
          create: { name: (r.categoryName || 'Worship').trim() },
        });
        await prisma.song.create({
          data: {
            songNumber: r.songNumber?.trim() || null,
            title: r.title!.trim(),
            language: r.language!.trim(),
            categoryId: cat.id,
            lyrics: r.lyrics!.trim(),
            audioUrl: r.audioUrl?.trim() || null,
            pdfUrl: r.pdfUrl?.trim() || null,
            copyrightNotice: r.copyrightNotice?.trim() || null,
            isPublished: r.isPublished !== undefined ? Boolean(r.isPublished) : false,
          },
        });
        createdCount++;
      }

      await logActivity({
        userId: req.user?.userId,
        action: 'BULK_IMPORT_SONGS',
        entity: 'Song',
        details: `created=${createdCount}, duplicates=${duplicateCount}, invalid=${invalidCount}`,
        ipAddress: req.ip,
      });

      res.json({ createdCount, duplicateCount, invalidCount });
    } catch (err) {
      console.error('import songs error:', err);
      res.status(500).json({ error: 'Failed to import songs' });
    }
  }
);

export default router;
