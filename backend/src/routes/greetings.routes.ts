import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { enforceTenantScope } from '../middleware/tenant.middleware';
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
          where: { userId: { in: userIds }, status: 'ACTIVE' },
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

export default router;
