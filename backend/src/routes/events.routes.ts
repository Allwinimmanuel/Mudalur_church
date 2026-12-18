import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope, resolvePublicChurchIdFromRequest } from '../middleware/churchAuth';
import { notifyApprovedChurchMembers } from '../lib/notificationService';
import { generateLiturgicalObservances } from '../utils/liturgicalCalendar';

const router = Router();

const DEFAULT_LIVE_CONFIG = {
  channelName: '',
  channelUrl: '',
  channelId: '',
  channelHandle: '',
  videoId: '',
  isLive: false,
  scheduledText: 'Sunday Worship: 10:30 AM',
  upcomingStreams: [] as Array<{
    id: string;
    title: string;
    date: string;
    time: string;
    description: string;
    youtubeUrl: string;
    videoId: string;
    embedUrl: string;
    isPublished: boolean;
  }>,
  recordings: [] as Array<{
    id: string;
    title: string;
    date: string;
    description: string;
    youtubeUrl: string;
    videoId: string;
    embedUrl: string;
    thumbnailUrl: string;
    category: 'WORSHIP_SERVICE' | 'YOUTH_MEETING' | 'SPECIAL_PROGRAMME' | 'OTHER';
    isPublished: boolean;
  }>,
};

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = String(input || '').trim();
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const match = parsed.pathname.match(/^\/(?:live|embed|shorts)\/([A-Za-z0-9_-]{11})/);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

export function isValidYouTubeChannelUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (host === 'youtube.com' || host === 'www.youtube.com') && /^\/(?:channel\/|@|c\/|user\/).+/.test(parsed.pathname);
  } catch {
    return false;
  }
}

function liveConfigKey(churchId?: number) {
  return churchId ? `youtube_live_config_${churchId}` : 'youtube_live_config';
}

async function readLiveConfig(churchId?: number) {
  const setting = await prisma.appSetting.findUnique({ where: { key: liveConfigKey(churchId) } });
  if (!setting) return { ...DEFAULT_LIVE_CONFIG, upcomingStreams: [], recordings: [] };
  try {
    const parsed = JSON.parse(setting.value);
    return {
      ...DEFAULT_LIVE_CONFIG,
      ...parsed,
      upcomingStreams: Array.isArray(parsed.upcomingStreams) ? parsed.upcomingStreams : [],
      recordings: Array.isArray(parsed.recordings) ? parsed.recordings : [],
    };
  } catch {
    return { ...DEFAULT_LIVE_CONFIG, upcomingStreams: [], recordings: [] };
  }
}

async function saveLiveConfig(config: typeof DEFAULT_LIVE_CONFIG, churchId?: number) {
  const key = liveConfigKey(churchId);
  const value = JSON.stringify(config);
  await prisma.appSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

// Public: YouTube Live configuration (published streams & recordings only)
router.get('/live-config', async (req: Request, res: Response) => {
  try {
    let churchId = await resolvePublicChurchIdFromRequest(req);
    if (!churchId && req.headers['x-church-id']) {
      churchId = Number(req.headers['x-church-id']) || null;
    }
    const cfg = await readLiveConfig(churchId || undefined);
    const safeVideoId = cfg.videoId ? extractYouTubeVideoId(cfg.videoId) : null;
    const todayStr = new Date().toISOString().slice(0, 10);
    const upcomingStreams = cfg.upcomingStreams
      .filter((s: any) => s.isPublished && String(s.date).slice(0, 10) >= todayStr)
      .sort((a: any, b: any) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    const finishedStreams = cfg.upcomingStreams.filter(
      (s: any) => s.isPublished && String(s.date).slice(0, 10) < todayStr
    );
    const recordings = [...cfg.recordings.filter((r: any) => r.isPublished), ...finishedStreams]
      .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
    res.json({
      channelName: cfg.channelName,
      channelUrl: cfg.channelUrl,
      channelId: cfg.channelId,
      channelHandle: cfg.channelHandle,
      videoId: safeVideoId || '',
      embedUrl: safeVideoId ? `https://www.youtube.com/embed/${safeVideoId}` : '',
      isLive: Boolean(cfg.isLive && safeVideoId),
      scheduledText: cfg.scheduledText,
      upcomingStreams,
      recordings,
    });
  } catch (err) {
    console.error('get live-config error:', err);
    res.status(500).json({ error: 'Failed to load live configuration' });
  }
});

// Admin: full YouTube Live configuration (including unpublished drafts)
router.get(
  '/live-config/admin',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      res.json(await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined));
    } catch (err) {
      console.error('get admin live-config error:', err);
      res.status(500).json({ error: 'Failed to load admin live configuration' });
    }
  }
);

// Admin: update YouTube Live channel & current stream configuration
router.put(
  '/live-config',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { channelName, channelUrl, channelId, videoId = '', isLive = false, scheduledText = '' } = req.body as {
        channelName?: string;
        channelUrl?: string;
        channelId?: string;
        videoId?: string;
        isLive?: boolean;
        scheduledText?: string;
      };
      if (channelUrl && !isValidYouTubeChannelUrl(channelUrl)) {
        res.status(400).json({ error: 'Invalid YouTube channel URL.' });
        return;
      }
      const cleanVideo = String(videoId || '').trim();
      let extractedId = '';
      if (cleanVideo) {
        const id = extractYouTubeVideoId(cleanVideo);
        if (!id) {
          res.status(400).json({ error: 'Invalid YouTube video URL or 11-character video ID.' });
          return;
        }
        extractedId = id;
      }
      if (Boolean(isLive) && !extractedId) {
        res.status(400).json({ error: 'A valid YouTube video URL or 11-character video ID is required when marking the stream LIVE.' });
        return;
      }
      const existing = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
      const updated = {
        ...existing,
        channelName: channelName?.trim() || existing.channelName,
        channelUrl: channelUrl?.trim() || existing.channelUrl,
        channelId: channelId?.trim() || existing.channelId,
        videoId: extractedId,
        isLive: Boolean(isLive),
        scheduledText: String(scheduledText || ''),
      };
      await saveLiveConfig(updated, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const bodyStreams = Array.isArray((req.body as { upcomingStreams?: Array<{ title?: string; date?: string; time?: string }> }).upcomingStreams)
        ? (req.body as { upcomingStreams: Array<{ title?: string; date?: string; time?: string }> }).upcomingStreams
        : [];
      const bodySermons = Array.isArray((req.body as { sermons?: Array<{ title?: string; date?: string }> }).sermons)
        ? (req.body as { sermons: Array<{ title?: string; date?: string }> }).sermons
        : [];
      if (authChurchId && bodyStreams.length > (existing.upcomingStreams?.length || 0) && bodyStreams[0]?.title) {
        const s = bodyStreams[0];
        await notifyApprovedChurchMembers({
          churchId: authChurchId,
          category: 'EVENT',
          title: `Upcoming Worship: ${s.title}`,
          message: [s.title, s.date || '', s.time || ''].filter(Boolean).join(' • '),
          dedupKey: `YT_STREAM:${authChurchId}:${Date.now()}`,
        });
      }
      if (authChurchId && bodySermons.length > (existing.sermons?.length || 0) && bodySermons[0]?.title) {
        const sr = bodySermons[0];
        await notifyApprovedChurchMembers({
          churchId: authChurchId,
          category: 'EVENT',
          title: `New Sermon: ${sr.title}`,
          message: [sr.title, sr.date || ''].filter(Boolean).join(' • '),
          dedupKey: `YT_SERMON:${authChurchId}:${Date.now()}`,
        });
      }
      res.json(updated);
    } catch (err) {
      console.error('put live-config error:', err);
      res.status(500).json({ error: 'Failed to save live configuration' });
    }
  }
);

// Admin: manage upcoming streams
router.post('/live-config/streams', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const { title, date, time = '', description = '', youtubeUrl, isPublished = false } = req.body;
    if (!title?.trim() || !date || Number.isNaN(new Date(date).getTime())) {
      res.status(400).json({ error: 'Valid stream title and date are required.' });
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    if (String(date).slice(0, 10) < todayStr) {
      res.status(400).json({ error: 'Cannot publish an upcoming stream for a past date.' });
      return;
    }
    const videoId = extractYouTubeVideoId(youtubeUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Valid YouTube video URL is required.' });
      return;
    }
    const cfg = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    const item = {
      id: `stream-${Date.now()}`,
      title: String(title).trim(),
      date: String(date).slice(0, 10),
      time: String(time).trim(),
      description: String(description).trim(),
      youtubeUrl: String(youtubeUrl).trim(),
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      isPublished: Boolean(isPublished),
    };
    cfg.upcomingStreams.push(item);
    await saveLiveConfig(cfg, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    res.status(201).json(item);
  } catch (err) {
    console.error('add stream error:', err);
    res.status(500).json({ error: 'Failed to add upcoming stream' });
  }
});

router.put('/live-config/streams/:id', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const cfg = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    const idx = cfg.upcomingStreams.findIndex((s: any) => s.id === req.params.id);
    if (idx === -1) { res.status(404).json({ error: 'Stream not found' }); return; }
    const b = req.body;
    let videoId = cfg.upcomingStreams[idx].videoId;
    if (b.youtubeUrl !== undefined) {
      const parsed = extractYouTubeVideoId(b.youtubeUrl);
      if (!parsed) { res.status(400).json({ error: 'Invalid YouTube URL' }); return; }
      videoId = parsed;
    }
    cfg.upcomingStreams[idx] = {
      ...cfg.upcomingStreams[idx],
      ...(b.title !== undefined ? { title: String(b.title).trim() } : {}),
      ...(b.date !== undefined ? { date: String(b.date).slice(0, 10) } : {}),
      ...(b.time !== undefined ? { time: String(b.time).trim() } : {}),
      ...(b.description !== undefined ? { description: String(b.description).trim() } : {}),
      ...(b.youtubeUrl !== undefined ? { youtubeUrl: String(b.youtubeUrl).trim(), videoId, embedUrl: `https://www.youtube.com/embed/${videoId}` } : {}),
      ...(b.isPublished !== undefined ? { isPublished: Boolean(b.isPublished) } : {}),
    };
    await saveLiveConfig(cfg, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    res.json(cfg.upcomingStreams[idx]);
  } catch (err) {
    console.error('update stream error:', err);
    res.status(500).json({ error: 'Failed to update stream' });
  }
});

router.delete('/live-config/streams/:id', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const cfg = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    cfg.upcomingStreams = cfg.upcomingStreams.filter((s: any) => s.id !== req.params.id);
    await saveLiveConfig(cfg, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    res.json({ message: 'Stream deleted' });
  } catch (err) {
    console.error('delete stream error:', err);
    res.status(500).json({ error: 'Failed to delete stream' });
  }
});

// Admin: manage previous recordings
router.post('/live-config/recordings', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const { title, date, description = '', youtubeUrl, category = 'WORSHIP_SERVICE', isPublished = false } = req.body;
    if (!title?.trim() || !date || Number.isNaN(new Date(date).getTime())) {
      res.status(400).json({ error: 'Valid recording title and date are required.' });
      return;
    }
    if (!['WORSHIP_SERVICE', 'YOUTH_MEETING', 'SPECIAL_PROGRAMME', 'OTHER'].includes(category)) {
      res.status(400).json({ error: 'Invalid recording category.' });
      return;
    }
    const videoId = extractYouTubeVideoId(youtubeUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Valid YouTube video URL is required.' });
      return;
    }
    const cfg = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    const item = {
      id: `rec-${Date.now()}`,
      title: String(title).trim(),
      date: String(date).slice(0, 10),
      description: String(description).trim(),
      youtubeUrl: String(youtubeUrl).trim(),
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      category,
      isPublished: Boolean(isPublished),
    };
    cfg.recordings.push(item);
    await saveLiveConfig(cfg, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    res.status(201).json(item);
  } catch (err) {
    console.error('add recording error:', err);
    res.status(500).json({ error: 'Failed to add recording' });
  }
});

router.put('/live-config/recordings/:id', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const cfg = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    const idx = cfg.recordings.findIndex((r: any) => r.id === req.params.id);
    if (idx === -1) { res.status(404).json({ error: 'Recording not found' }); return; }
    const b = req.body;
    let videoId = cfg.recordings[idx].videoId;
    if (b.youtubeUrl !== undefined) {
      const parsed = extractYouTubeVideoId(b.youtubeUrl);
      if (!parsed) { res.status(400).json({ error: 'Invalid YouTube URL' }); return; }
      videoId = parsed;
    }
    cfg.recordings[idx] = {
      ...cfg.recordings[idx],
      ...(b.title !== undefined ? { title: String(b.title).trim() } : {}),
      ...(b.date !== undefined ? { date: String(b.date).slice(0, 10) } : {}),
      ...(b.description !== undefined ? { description: String(b.description).trim() } : {}),
      ...(b.category !== undefined ? { category: b.category } : {}),
      ...(b.youtubeUrl !== undefined ? { youtubeUrl: String(b.youtubeUrl).trim(), videoId, embedUrl: `https://www.youtube.com/embed/${videoId}`, thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` } : {}),
      ...(b.isPublished !== undefined ? { isPublished: Boolean(b.isPublished) } : {}),
    };
    await saveLiveConfig(cfg, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    res.json(cfg.recordings[idx]);
  } catch (err) {
    console.error('update recording error:', err);
    res.status(500).json({ error: 'Failed to update recording' });
  }
});

router.delete('/live-config/recordings/:id', requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const cfg = await readLiveConfig(Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    cfg.recordings = cfg.recordings.filter((r: any) => r.id !== req.params.id);
    await saveLiveConfig(cfg, Number((req as any).scopedChurchId || (req as any).user?.churchId || req.headers['x-church-id']) || undefined);
    res.json({ message: 'Recording deleted' });
  } catch (err) {
    console.error('delete recording error:', err);
    res.status(500).json({ error: 'Failed to delete recording' });
  }
});

// Public: published events only
router.get('/events', async (req: Request, res: Response) => {
  try {
    const churchId = await resolvePublicChurchIdFromRequest(req);
    if (churchId === null) {
      res.json([]);
      return;
    }
    const { category, categoryGroup, status, search } = req.query as Record<string, string>;
    const where: Record<string, unknown> = { isPublished: true, churchId };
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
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
  '/events/generate-annual-programme',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const year = Number(req.body?.year) || new Date().getUTCFullYear();
      let createdCount = 0;
      let skippedCount = 0;

      for (let dayOffset = 0; dayOffset < 10; dayOffset++) {
        const startDate = new Date(Date.UTC(year, 8, 23 + dayOffset)); // Sep 23 – Oct 2
        const nextDate = new Date(Date.UTC(year, 8, 24 + dayOffset));
        const existing = await prisma.event.findFirst({
          where: {
            categoryGroup: 'Annual Festival Programme',
            startDate: { gte: startDate, lt: nextDate },
          },
          select: { id: true },
        });
        if (existing) {
          skippedCount++;
          continue;
        }
        await prisma.event.create({
          data: {
            name: `Annual Church Festival - Day ${dayOffset + 1} (${year})`,
            category: 'Annual Festival Programme',
            categoryGroup: 'Annual Festival Programme',
            startDate,
            venue: 'Main Sanctuary',
            isPublished: false,
            status: 'UPCOMING',
          },
        });
        createdCount++;
      }

      res.json({ year, createdCount, skippedCount });
    } catch (err) {
      console.error('generate-annual-programme error:', err);
      res.status(500).json({ error: 'Failed to generate annual programme drafts' });
    }
  }
);

router.post(
  '/events',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      if (!b.name?.trim() || !b.startDate || Number.isNaN(new Date(b.startDate).getTime())) {
        res.status(400).json({ error: 'Valid event name and startDate are required.' });
        return;
      }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const event = await prisma.event.create({
        data: {
          churchId: authChurchId ?? null,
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
      if (b.notifyMembers !== false) {
        await notifyApprovedChurchMembers({
          churchId: event.churchId,
          category: 'EVENT',
          title: `New Event: ${event.name}`,
          message: [
            `${event.name} on ${event.startDate.toLocaleDateString('en-IN')}`,
            b.eventTime ? `Time: ${b.eventTime}` : '',
            event.venue ? `Venue: ${event.venue}` : '',
            b.coordinator ? `Coordinator: ${b.coordinator}` : '',
            event.description ? event.description.slice(0, 120) : '',
          ].filter(Boolean).join(' • '),
          dedupKey: `EVENT_CREATED:${event.id}`,
        });
      }
      res.status(201).json(event);
    } catch (err) {
      console.error('create event error:', err);
      res.status(500).json({ error: 'Failed to create event' });
    }
  }
);

router.put(
  '/events/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid event ID' });
        return;
      }

      const existing = await prisma.event.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }

      const b = req.body;
      if (b.name !== undefined && !String(b.name).trim()) {
        res.status(400).json({ error: 'Event name cannot be empty.' });
        return;
      }

      let nextStart = existing.startDate;
      if (b.startDate !== undefined) {
        const parsed = new Date(b.startDate);
        if (Number.isNaN(parsed.getTime())) {
          res.status(400).json({ error: 'Invalid startDate.' });
          return;
        }
        nextStart = parsed;
      }

      let nextEnd = existing.endDate;
      if (b.endDate !== undefined) {
        if (b.endDate === null || b.endDate === '') {
          nextEnd = null;
        } else {
          const parsedEnd = new Date(b.endDate);
          if (Number.isNaN(parsedEnd.getTime())) {
            res.status(400).json({ error: 'Invalid endDate.' });
            return;
          }
          nextEnd = parsedEnd;
        }
      }

      if (nextEnd && nextEnd < nextStart) {
        res.status(400).json({ error: 'endDate cannot be earlier than startDate.' });
        return;
      }

      const event = await prisma.event.update({
        where: { id },
        data: {
          name: b.name !== undefined ? String(b.name).trim() : undefined,
          description: b.description,
          startDate: b.startDate !== undefined ? nextStart : undefined,
          endDate: b.endDate !== undefined ? nextEnd : undefined,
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
      if (b.status === 'CANCELLED') {
        await notifyApprovedChurchMembers({
          churchId: event.churchId,
          category: 'EVENT',
          title: `Event Cancelled: ${event.name}`,
          message: `${event.name} has been cancelled.`,
          dedupKey: `EVENT_CANCELLED:${event.id}`,
        });
      } else if (b.notifyMembers !== false) {
        await notifyApprovedChurchMembers({
          churchId: event.churchId,
          category: 'EVENT',
          title: `Event Updated: ${event.name}`,
          message: [
            `${event.name} on ${event.startDate.toLocaleDateString('en-IN')}`,
            b.eventTime ? `Time: ${b.eventTime}` : '',
            event.venue ? `Venue: ${event.venue}` : '',
            b.coordinator ? `Coordinator: ${b.coordinator}` : '',
          ].filter(Boolean).join(' • '),
          dedupKey: `EVENT_UPDATED:${event.id}:${Date.now()}`,
        });
      }
      res.json(event);
    } catch (err) {
      console.error('update event error:', err);
      res.status(500).json({ error: 'Failed to update event' });
    }
  }
);

router.patch(
  '/events/:id/publish',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const existing = await prisma.event.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }
      if (authChurchId !== undefined && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Access denied for this church.' });
        return;
      }
      await prisma.event.delete({ where: { id } });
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
    if (!Number.isInteger(eventId) || eventId <= 0) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    if (!event.isPublished) {
      res.status(403).json({ error: 'Registration is not available for unpublished events.' });
      return;
    }
    if (!event.requiresReg) {
      res.status(400).json({ error: 'This event does not require registration.' });
      return;
    }
    if (event.status === 'COMPLETED' || event.status === 'CANCELLED') {
      res.status(400).json({ error: 'Registration is closed for this event.' });
      return;
    }

    const { guestName, phone, memberId, notes } = req.body as {
      guestName?: string;
      phone?: string;
      memberId?: number;
      notes?: string;
    };
    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone) {
      res.status(400).json({ error: 'Phone number is required' });
      return;
    }

    const parsedMemberId = memberId !== undefined && memberId !== null ? Number(memberId) : null;
    if (parsedMemberId !== null) {
      const dupMember = await prisma.eventRegistration.findFirst({
        where: { eventId, memberId: parsedMemberId },
        select: { id: true },
      });
      if (dupMember) {
        res.status(409).json({ error: 'This member is already registered for the event.' });
        return;
      }
    }

    const dupPhone = await prisma.eventRegistration.findFirst({
      where: { eventId, phone: cleanPhone },
      select: { id: true },
    });
    if (dupPhone) {
      res.status(409).json({ error: 'This phone number is already registered for the event.' });
      return;
    }

    const reg = await prisma.eventRegistration.create({
      data: {
        eventId,
        memberId: parsedMemberId,
        guestName: guestName?.trim() || null,
        phone: cleanPhone,
        notes: notes?.trim() || null,
      },
      select: {
        id: true,
        eventId: true,
        memberId: true,
        guestName: true,
        phone: true,
        notes: true,
        createdAt: true,
      },
    });
    res.status(201).json(reg);
  } catch (err) {
    console.error('event registration error:', err);
    res.status(500).json({ error: 'Failed to register for event' });
  }
});

// Admin / Coordinator: list registrations for an event
router.get(
  '/events/:id/registrations',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const eventId = Number(req.params.id);
      if (!Number.isInteger(eventId) || eventId <= 0) {
        res.status(400).json({ error: 'Invalid event ID' });
        return;
      }
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, name: true, startDate: true, requiresReg: true },
      });
      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }
      const registrations = await prisma.eventRegistration.findMany({
        where: { eventId },
        include: {
          member: { select: { id: true, memberCode: true, fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ event, registrations });
    } catch (err) {
      console.error('get event registrations error:', err);
      res.status(500).json({ error: 'Failed to load event registrations' });
    }
  }
);

// Admin / Coordinator: update attendance status (REGISTERED | PRESENT | ABSENT)
router.patch(
  '/events/:id/registrations/:regId/attendance',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const eventId = Number(req.params.id);
      const regId = Number(req.params.regId);
      const status = String(req.body?.attendanceStatus || '').toUpperCase();
      if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(regId) || regId <= 0) {
        res.status(400).json({ error: 'Invalid event or registration ID' });
        return;
      }
      if (!['REGISTERED', 'PRESENT', 'ABSENT'].includes(status)) {
        res.status(400).json({ error: 'attendanceStatus must be REGISTERED, PRESENT, or ABSENT' });
        return;
      }
      const existing = await prisma.eventRegistration.findFirst({
        where: { id: regId, eventId },
      });
      if (!existing) {
        res.status(404).json({ error: 'Registration not found for this event' });
        return;
      }
      const updated = await prisma.eventRegistration.update({
        where: { id: regId },
        data: { attendanceStatus: status },
      });
      res.json(updated);
    } catch (err) {
      console.error('update attendance error:', err);
      res.status(500).json({ error: 'Failed to update attendance' });
    }
  }
);

// Admin / Coordinator: export event registrations to Excel
router.get(
  '/events/:id/registrations/export',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'EVENT_COORDINATOR'),
  async (req: Request, res: Response) => {
    try {
      const XLSX = require('xlsx');
      const eventId = Number(req.params.id);
      if (!Number.isInteger(eventId) || eventId <= 0) {
        res.status(400).json({ error: 'Invalid event ID' });
        return;
      }
      const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, name: true } });
      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }
      const regs = await prisma.eventRegistration.findMany({
        where: { eventId },
        include: { member: { select: { memberCode: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
      });
      const rows = regs.map((r) => ({
        'Registration ID': r.id,
        'Registrant Name': r.member?.fullName || r.guestName || 'Guest',
        'Type': r.member ? `Member (${r.member.memberCode})` : 'Guest',
        'Phone': r.phone,
        'Attendance': r.attendanceStatus,
        'Notes': r.notes || '',
        'Registered At': r.createdAt.toISOString().split('T')[0],
      }));
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Registrations');
      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="event-${eventId}-registrations.xlsx"`);
      res.send(buf);
    } catch (err) {
      console.error('export event registrations error:', err);
      res.status(500).json({ error: 'Failed to export registrations' });
    }
  }
);

// Auto-delete expired events & festivals (past yesterday in IST)
async function cleanupExpiredEventsAndFestivals() {
  try {
    const istDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const startOfToday = new Date(`${istDateStr}T00:00:00.000Z`);
    await Promise.all([
      prisma.festival.deleteMany({
        where: {
          OR: [
            { endDate: { lt: startOfToday } },
            { endDate: null, startDate: { lt: startOfToday } },
          ],
        },
      }),
      prisma.event.deleteMany({
        where: {
          OR: [
            { endDate: { lt: startOfToday } },
            { endDate: null, startDate: { lt: startOfToday } },
          ],
        },
      }),
    ]);
  } catch (err) {
    console.error('cleanupExpiredEventsAndFestivals error:', err);
  }
}

// Public: published festivals only
router.get('/festivals', async (_req: Request, res: Response) => {
  try {
    await cleanupExpiredEventsAndFestivals();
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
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
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (festival.isPublished && authChurchId) {
        await notifyApprovedChurchMembers({
          churchId: authChurchId,
          category: 'EVENT',
          title: `Festival: ${festival.name}`,
          message: [
            `${festival.name} on ${festival.startDate.toLocaleDateString('en-IN')}`,
            festival.venue ? `Venue: ${festival.venue}` : '',
            festival.description ? festival.description.slice(0, 120) : '',
          ].filter(Boolean).join(' • '),
          dedupKey: `FESTIVAL_PUBLISHED:${festival.id}:${Date.now()}`,
        });
      }
      res.json(festival);
    } catch (err) {
      console.error('publish festival error:', err);
      res.status(500).json({ error: 'Failed to update festival publish status' });
    }
  }
);

router.post(
  '/festivals',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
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

router.delete(
  '/festivals/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) {
        res.status(400).json({ error: 'Invalid festival ID' });
        return;
      }
      const existing = await prisma.festival.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Festival not found' });
        return;
      }
      await prisma.festival.delete({ where: { id } });
      res.json({ success: true });
    } catch (err) {
      console.error('delete festival error:', err);
      res.status(500).json({ error: 'Failed to delete festival' });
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
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const b = req.body;
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const schedule = await prisma.worshipSchedule.create({
        data: {
          churchId: authChurchId ?? null,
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
