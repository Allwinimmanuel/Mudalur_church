import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { sendCelebrationEmail } from '../utils/emailOtp';

const router = Router();
const MANAGE_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] as const;

function getChurchId(req: Request): number {
  const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
  if (authChurchId !== undefined) return authChurchId;
  return Number(req.headers['x-church-id'] || req.query.churchId || 1);
}

async function generateAiGreetingAndPoster(eventName: string, churchName: string): Promise<{ message: string; posterUrl: string }> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error('AI poster generation requires OPENAI_API_KEY to be configured on the server.'),
      { statusCode: 503 }
    );
  }

  const textRes = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Write a warm, concise Christian church greeting message (2-3 sentences) for the given occasion and church name.',
        },
        { role: 'user', content: `Occasion: ${eventName}\nChurch: ${churchName}` },
      ],
      max_tokens: 180,
    }),
  });
  if (!textRes.ok) {
    throw new Error(`AI greeting text generation failed (${textRes.status}).`);
  }
  const textJson = (await textRes.json()) as any;
  const message =
    textJson?.choices?.[0]?.message?.content?.trim() ||
    `Warm ${eventName} blessings to you and your family from ${churchName}!`;

  const imgRes = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'dall-e-3',
      prompt: `A warm, elegant Christian church greeting poster for "${eventName}" from "${churchName}". Mobile portrait layout, subtle cross motif, soft golden light, clean typography space, dignified and uplifting.`,
      n: 1,
      size: '1024x1792',
    }),
  });
  if (!imgRes.ok) {
    throw new Error(`AI poster image generation failed (${imgRes.status}).`);
  }
  const imgJson = (await imgRes.json()) as any;
  const posterUrl = imgJson?.data?.[0]?.url;
  if (!posterUrl) {
    throw new Error('AI poster generation returned no image URL.');
  }
  return { message, posterUrl };
}

router.post('/generate', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const createdBy = req.user!.userId;
    const eventName = String(req.body?.eventName || '').trim();
    if (!eventName) {
      res.status(400).json({ error: 'Event name is required.' });
      return;
    }

    const church = await prisma.church.findUnique({ where: { id: churchId }, select: { name: true } });
    const churchName = church?.name || 'Church Connect';
    const { message, posterUrl } = await generateAiGreetingAndPoster(eventName, churchName);

    const campaign = await (prisma as any).greetingCampaign.create({
      data: {
        churchId,
        eventName,
        message,
        posterUrl,
        status: 'GENERATED',
        createdBy,
      },
    });
    res.status(201).json({ campaign });
  } catch (err: any) {
    const code = err?.statusCode || 500;
    res.status(code).json({ error: err?.message || 'Failed to generate greeting poster.' });
  }
});

router.get('/campaigns', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const campaigns = await (prisma as any).greetingCampaign.findMany({
      where: { churchId },
      include: { recipients: { select: { status: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({
      campaigns: campaigns.map((c: any) => ({
        id: c.id,
        churchId: c.churchId,
        eventName: c.eventName,
        message: c.message,
        posterUrl: c.posterUrl,
        status: c.status,
        sentAt: c.sentAt,
        createdAt: c.createdAt,
        counts: {
          sent: c.recipients.filter((r: any) => r.status === 'SENT').length,
          failed: c.recipients.filter((r: any) => r.status === 'FAILED').length,
          pending: c.recipients.filter((r: any) => r.status === 'PENDING').length,
        },
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load greeting campaigns.' });
  }
});

router.patch('/campaigns/:id', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await (prisma as any).greetingCampaign.findUnique({ where: { id } });
    if (!existing || existing.churchId !== churchId) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    const campaign = await (prisma as any).greetingCampaign.update({
      where: { id },
      data: { message },
    });
    res.json({ campaign });
  } catch {
    res.status(500).json({ error: 'Failed to update campaign.' });
  }
});

router.post('/campaigns/:id/send', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const campaign = await (prisma as any).greetingCampaign.findUnique({ where: { id } });
    if (!campaign || campaign.churchId !== churchId) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    if (campaign.status === 'SENDING') {
      res.status(409).json({ error: 'Campaign is already sending.' });
      return;
    }

    await (prisma as any).greetingCampaign.update({ where: { id }, data: { status: 'SENDING' } });

    const approvedMemberships = await prisma.memberChurch.findMany({
      where: { churchId, approvalStatus: 'APPROVED', isActive: true },
      select: { userId: true },
    });
    const userIds = Array.from(new Set(approvedMemberships.map((m) => m.userId)));
    const members = userIds.length
      ? await prisma.member.findMany({
          where: { churchId, userId: { in: userIds }, status: 'ACTIVE' },
          select: { id: true, userId: true, email: true, fullName: true },
        })
      : [];

    let sentCount = 0;
    let failedCount = 0;
    for (const m of members) {
      const existingRec = await (prisma as any).greetingRecipient.findUnique({
        where: { campaignId_memberId: { campaignId: id, memberId: m.id } },
      });
      if (existingRec?.status === 'SENT') {
        sentCount++;
        continue;
      }

      const rec =
        existingRec ||
        (await (prisma as any).greetingRecipient.create({
          data: { campaignId: id, memberId: m.id, userId: m.userId, email: m.email, status: 'PENDING' },
        }));

      try {
        if (m.email) {
          await sendCelebrationEmail(m.email, campaign.eventName, campaign.message);
        }
        if (m.userId) {
          await prisma.notification.create({
            data: {
              churchId,
              userId: m.userId,
              category: 'GENERAL',
              title: campaign.eventName,
              message: campaign.message,
            },
          });
        }
        await (prisma as any).greetingRecipient.update({
          where: { id: rec.id },
          data: { status: 'SENT', sentAt: new Date(), errorMessage: null },
        });
        sentCount++;
      } catch (e: any) {
        await (prisma as any).greetingRecipient.update({
          where: { id: rec.id },
          data: { status: 'FAILED', errorMessage: e?.message || 'Delivery failed' },
        });
        failedCount++;
      }
    }

    const finalStatus =
      failedCount === 0 && sentCount > 0
        ? 'SENT'
        : sentCount > 0 && failedCount > 0
          ? 'PARTIALLY_SENT'
          : failedCount > 0
            ? 'FAILED'
            : 'SENT';

    const updated = await (prisma as any).greetingCampaign.update({
      where: { id },
      data: { status: finalStatus, sentAt: new Date() },
    });

    res.json({ campaign: updated, sentCount, failedCount });
  } catch (err) {
    console.error('send campaign error:', err);
    res.status(500).json({ error: 'Failed to send greeting campaign.' });
  }
});

import { sendPushToUser } from '../lib/pushService';

const BIRTHDAY_VERSES = [
  { ta: 'கர்த்தர் உன்னை ஆசீர்வதித்து, உன்னைக் காக்கக்கடவர். — எண்ணாகமம் 6:24', en: 'The Lord bless you and keep you. — Numbers 6:24' },
  { ta: 'உன் வழிகளிலெல்லாம் அவரை நினைத்துக்கொள், அப்பொழுது அவர் உன் பாதைகளைச் செவ்வைப்படுத்துவார். — நீதிமொழிகள் 3:6', en: 'In all your ways acknowledge Him, and He shall direct your paths. — Proverbs 3:6' },
];

function getIstMonthDay(now: Date = new Date()): { month: number; day: number } {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', month: 'numeric', day: 'numeric' });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return { month: Number(parts.month), day: Number(parts.day) };
}

// Member Wishes Feed: today's visible Birthdays & Anniversaries for active church
router.get('/wishes/feed', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const { month, day } = getIstMonthDay();
    const userId = req.user?.userId;

    const [birthdays, anniversaries, logs] = await Promise.all([
      prisma.birthday.findMany({
        where: { isVisible: true, birthMonth: month, birthDay: day, member: { churchId, status: 'ACTIVE' } },
        include: { member: { select: { id: true, userId: true, fullName: true, profilePhoto: true } } },
      }),
      prisma.anniversary.findMany({
        where: { isVisible: true, annivMonth: month, annivDay: day, member: { churchId, status: 'ACTIVE' } },
        include: { member: { select: { id: true, userId: true, fullName: true, profilePhoto: true } } },
      }),
      prisma.greetingLog.findMany({
        where: { occasionType: { startsWith: 'WISH_' } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    ]);

    const items = [
      ...birthdays.map((b, idx) => {
        const reactKey = `WISH_REACT_BIRTHDAY:${b.id}`;
        const replyKey = `WISH_REPLY_BIRTHDAY:${b.id}`;
        const reactions = logs.filter((l) => l.occasionType === reactKey);
        const replies = logs.filter((l) => l.occasionType === replyKey);
        const verse = BIRTHDAY_VERSES[(b.id + idx) % BIRTHDAY_VERSES.length];
        return {
          id: b.id,
          type: 'BIRTHDAY' as const,
          memberId: b.member.id,
          recipientUserId: b.member.userId,
          title: b.member.fullName,
          photoUrl: b.member.profilePhoto,
          messageTa: `பிறந்தநாள் நல்வாழ்த்துக்கள், ${b.member.fullName}!`,
          messageEn: `Happy Birthday, ${b.member.fullName}!`,
          verseTa: verse.ta,
          verseEn: verse.en,
          reactionCount: reactions.length,
          hasReacted: userId ? reactions.some((r) => r.memberId === userId) : false,
          replies: replies.map((r) => ({ id: r.id, authorName: r.language || 'Member', message: r.message, createdAt: r.createdAt })),
        };
      }),
      ...anniversaries.map((a) => {
        const reactKey = `WISH_REACT_ANNIVERSARY:${a.id}`;
        const replyKey = `WISH_REPLY_ANNIVERSARY:${a.id}`;
        const reactions = logs.filter((l) => l.occasionType === reactKey);
        const replies = logs.filter((l) => l.occasionType === replyKey);
        const couple = a.spouseName ? `${a.member.fullName} & ${a.spouseName}` : a.member.fullName;
        return {
          id: a.id,
          type: 'ANNIVERSARY' as const,
          memberId: a.member.id,
          recipientUserId: a.member.userId,
          title: couple,
          photoUrl: a.couplePhoto || a.member.profilePhoto,
          messageTa: `திருமண நாள் நல்வாழ்த்துக்கள், ${couple}!`,
          messageEn: `Happy Wedding Anniversary, ${couple}!`,
          verseTa: 'தேவன் இணைத்ததை மனுஷன் பிரிக்காதிருக்கக்கடவன். — மத்தேயு 19:6',
          verseEn: 'What God has joined together, let no one separate. — Matthew 19:6',
          reactionCount: reactions.length,
          hasReacted: userId ? reactions.some((r) => r.memberId === userId) : false,
          replies: replies.map((r) => ({ id: r.id, authorName: r.language || 'Member', message: r.message, createdAt: r.createdAt })),
        };
      }),
    ];

    res.json({ date: `${month}/${day}`, items });
  } catch (err) {
    console.error('wishes/feed error:', err);
    res.status(500).json({ error: 'Failed to load wishes feed.' });
  }
});

// Toggle 🙏 reaction on a wish (prevents duplicates, allows removal)
router.post('/wishes/:type/:id/react', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const wishType = String(req.params.type || '').toUpperCase();
    const wishId = Number(req.params.id);
    const userId = req.user?.userId;
    if (!userId || !['BIRTHDAY', 'ANNIVERSARY'].includes(wishType) || Number.isNaN(wishId)) {
      res.status(400).json({ error: 'Invalid wish reaction request.' });
      return;
    }
    const key = `WISH_REACT_${wishType}:${wishId}`;
    const existing = await prisma.greetingLog.findFirst({
      where: { occasionType: key, memberId: userId },
    });
    if (existing) {
      await prisma.greetingLog.delete({ where: { id: existing.id } });
      res.json({ reacted: false });
      return;
    }
    await prisma.greetingLog.create({
      data: {
        memberId: userId,
        occasionType: key,
        occasionYear: new Date().getFullYear(),
        channel: 'IN_APP',
        language: (req.user?.fullName || 'Member').slice(0, 10),
        message: '🙏',
        status: 'SENT',
      },
    });
    res.json({ reacted: true });
  } catch (err) {
    console.error('wishes/react error:', err);
    res.status(500).json({ error: 'Failed to update reaction.' });
  }
});

// Post a reply to a wish + notify recipient
router.post('/wishes/:type/:id/replies', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const wishType = String(req.params.type || '').toUpperCase();
    const wishId = Number(req.params.id);
    const userId = req.user?.userId;
    const message = String(req.body?.message || '').trim();
    if (!userId || !['BIRTHDAY', 'ANNIVERSARY'].includes(wishType) || Number.isNaN(wishId) || !message) {
      res.status(400).json({ error: 'Reply message is required.' });
      return;
    }
    const churchId = getChurchId(req);
    const key = `WISH_REPLY_${wishType}:${wishId}`;
    const reply = await prisma.greetingLog.create({
      data: {
        memberId: userId,
        occasionType: key,
        occasionYear: new Date().getFullYear(),
        channel: 'IN_APP',
        language: (req.user?.fullName || 'Member').slice(0, 10),
        message: message.slice(0, 500),
        status: 'SENT',
      },
    });

    // Notify wish recipient if they have a linked user account
    let recipientUserId: number | null = null;
    if (wishType === 'BIRTHDAY') {
      const b = await prisma.birthday.findUnique({ where: { id: wishId }, include: { member: { select: { userId: true } } } });
      recipientUserId = b?.member.userId ?? null;
    } else {
      const a = await prisma.anniversary.findUnique({ where: { id: wishId }, include: { member: { select: { userId: true } } } });
      recipientUserId = a?.member.userId ?? null;
    }

    if (recipientUserId && recipientUserId !== userId) {
      const notifTitle = 'New Wish Reply 🙏';
      const notifBody = `${req.user?.fullName || 'A member'}: "${message.slice(0, 100)}"`;
      await prisma.notification.create({
        data: { churchId, userId: recipientUserId, title: notifTitle, message: notifBody, channel: 'IN_APP', status: 'SENT' },
      });
      await sendPushToUser(recipientUserId, notifTitle, notifBody, { type: 'WISH_REPLY', wishType, wishId: String(wishId) }).catch(() => {});
    }

    res.status(201).json({ id: reply.id, authorName: reply.language, message: reply.message, createdAt: reply.createdAt });
  } catch (err) {
    console.error('wishes/replies error:', err);
    res.status(500).json({ error: 'Failed to post reply.' });
  }
});

export default router;
