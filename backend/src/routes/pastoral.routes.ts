import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { sendPushToUser } from '../lib/pushService';
import { logActivity } from '../utils/audit';
import { notifyUserInChurch, notifyApprovedChurchMembers } from '../lib/notificationService';
import { sendCelebrationEmail } from '../utils/emailOtp';

const router = Router();

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function getOccurrenceInYear(date: Date, year: number): Date {
  const m = date.getUTCMonth();
  let d = date.getUTCDate();
  if (m === 1 && d === 29 && !isLeapYear(year)) d = 28;
  return new Date(Date.UTC(year, m, d));
}

function getKolkataDateParts(now: Date): { year: number; month: number; day: number } {
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  return { year: ist.getUTCFullYear(), month: ist.getUTCMonth(), day: ist.getUTCDate() };
}

function daysUntilNextOccurrence(date: Date, now: Date): number {
  const { year, month, day } = getKolkataDateParts(now);
  const todayUtc = new Date(Date.UTC(year, month, day));
  let next = getOccurrenceInYear(date, year);
  if (next < todayUtc) {
    next = getOccurrenceInYear(date, year + 1);
  }
  return Math.round((next.getTime() - todayUtc.getTime()) / (1000 * 60 * 60 * 24));
}

function calcAge(dob: Date, now: Date): number {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const mDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

// Public: today's consented birthday & anniversary wishes (names & photos only)
router.get('/public-wishes', async (_req: Request, res: Response) => {
  try {
    const members = await prisma.member.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        fullName: true,
        profilePhoto: true,
        dateOfBirth: true,
        weddingAnniversary: true,
        showBirthdayPublic: true,
        showAnniversaryPublic: true,
      },
    });
    const now = new Date();
    const birthdays = members
      .filter((m) => m.showBirthdayPublic && m.dateOfBirth && daysUntilNextOccurrence(m.dateOfBirth, now) === 0)
      .map((m) => ({ id: m.id, fullName: m.fullName, profilePhoto: m.profilePhoto }));
    const anniversaries = members
      .filter((m) => m.showAnniversaryPublic && m.weddingAnniversary && daysUntilNextOccurrence(m.weddingAnniversary, now) === 0)
      .map((m) => ({ id: m.id, fullName: m.fullName, profilePhoto: m.profilePhoto }));

    res.json({ birthdays, anniversaries });
  } catch (err) {
    console.error('public-wishes error:', err);
    res.status(500).json({ error: 'Failed to load public wishes.' });
  }
});

// Authenticated Member: consented church members' birthdays (no DOB/age/email/phone)
router.get('/member-birthdays', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const monthParam = req.query.month !== undefined ? Number(req.query.month) : undefined;
    const members = await prisma.member.findMany({
      where: { status: 'ACTIVE', showBirthdayPublic: true, dateOfBirth: { not: null } },
      select: {
        id: true,
        fullName: true,
        profilePhoto: true,
        dateOfBirth: true,
      },
    });

    const now = new Date();
    const mapped = members.map((m) => {
      const dob = m.dateOfBirth!;
      return {
        id: m.id,
        fullName: m.fullName,
        profilePhoto: m.profilePhoto,
        month: dob.getUTCMonth() + 1,
        day: dob.getUTCDate(),
        daysUntil: daysUntilNextOccurrence(dob, now),
      };
    });

    const sorted = mapped.sort((a, b) => a.daysUntil - b.daysUntil);
    const todaysBirthdays = sorted.filter((b) => b.daysUntil === 0);
    const upcoming7 = sorted.filter((b) => b.daysUntil <= 7);
    const upcoming30 = sorted.filter((b) => b.daysUntil <= 30);
    const monthBirthdays =
      monthParam !== undefined && !Number.isNaN(monthParam)
        ? sorted.filter((b) => b.month === monthParam)
        : sorted.filter((b) => b.month === now.getUTCMonth() + 1);

    res.json({ todaysBirthdays, upcoming7, upcoming30, monthBirthdays });
  } catch (err) {
    console.error('member-birthdays error:', err);
    res.status(500).json({ error: 'Failed to load member birthdays.' });
  }
});

// Admin / Pastor / Elder: full celebrations calendar (Today, Tomorrow, 7d, 30d)
router.get(
  '/celebrations',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { locality, familyId, ageGroup } = req.query as Record<string, string>;
      const where: Record<string, unknown> = {
        ...(authChurchId !== undefined ? { churchId: authChurchId } : {}),
        status: 'ACTIVE',
      };
      if (locality) where.locality = locality;
      if (familyId && !Number.isNaN(Number(familyId))) where.familyId = Number(familyId);

      const members = await prisma.member.findMany({
        where,
        select: {
          id: true,
          memberCode: true,
          fullName: true,
          spouseName: true,
          phone: true,
          email: true,
          profilePhoto: true,
          dateOfBirth: true,
          weddingAnniversary: true,
          locality: true,
          birthdayGreetingConsent: true,
          anniversaryGreetingConsent: true,
          family: { select: { id: true, familyName: true } },
        },
      });

      const now = new Date();
      const filtered = members.filter((m) => {
        if (!ageGroup || ageGroup === 'ALL' || !m.dateOfBirth) return true;
        const age = calcAge(m.dateOfBirth, now);
        if (ageGroup === 'CHILDREN') return age < 18;
        if (ageGroup === 'SENIORS') return age >= 60;
        if (ageGroup === 'ADULTS') return age >= 18 && age < 60;
        return true;
      });

      const birthdays = filtered
        .filter((m) => m.dateOfBirth)
        .map((m) => ({
          ...m,
          age: calcAge(m.dateOfBirth!, now),
          daysUntil: daysUntilNextOccurrence(m.dateOfBirth!, now),
        }))
        .filter((m) => m.daysUntil <= 30)
        .sort((a, b) => a.daysUntil - b.daysUntil);

      const anniversaries = filtered
        .filter((m) => m.weddingAnniversary)
        .map((m) => ({
          ...m,
          daysUntil: daysUntilNextOccurrence(m.weddingAnniversary!, now),
        }))
        .filter((m) => m.daysUntil <= 30)
        .sort((a, b) => a.daysUntil - b.daysUntil);

      res.json({
        todaysBirthdays: birthdays.filter((b) => b.daysUntil === 0),
        tomorrowsBirthdays: birthdays.filter((b) => b.daysUntil === 1),
        upcoming7Birthdays: birthdays.filter((b) => b.daysUntil <= 7),
        upcoming30Birthdays: birthdays,
        todaysAnniversaries: anniversaries.filter((a) => a.daysUntil === 0),
        upcoming30Anniversaries: anniversaries,
      });
    } catch (err) {
      console.error('pastoral/celebrations error:', err);
      res.status(500).json({ error: 'Failed to load celebrations.' });
    }
  }
);

// Member self-service: submit own DOB / anniversary / privacy preferences
// Authenticated Member: get own celebration dates, approval statuses & consent
router.get('/me/celebrations', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const member = await prisma.member.findFirst({
      where: { userId: req.user!.userId },
      select: {
        dateOfBirth: true,
        pendingDob: true,
        birthdayApprovalStatus: true,
        weddingAnniversary: true,
        pendingAnniversary: true,
        anniversaryApprovalStatus: true,
        showBirthdayPublic: true,
        showAnniversaryPublic: true,
      },
    });
    if (!member) {
      res.status(404).json({ error: 'Member profile not found.' });
      return;
    }
    const birthdayApprovalStatus =
      !member.dateOfBirth && !member.pendingDob
        ? 'NOT_PROVIDED'
        : member.birthdayApprovalStatus;
    const anniversaryApprovalStatus =
      !member.weddingAnniversary && !member.pendingAnniversary
        ? 'NOT_PROVIDED'
        : member.anniversaryApprovalStatus;

    res.json({
      ...member,
      birthdayApprovalStatus,
      anniversaryApprovalStatus,
    });
  } catch (err) {
    console.error('get me/celebrations error:', err);
    res.status(500).json({ error: 'Failed to load celebration preferences.' });
  }
});

router.patch('/me/celebrations', requireAuth, enforceTenantScope, async (req: Request, res: Response) => {
  try {
    const member = await prisma.member.findFirst({ where: { userId: req.user!.userId } });
    if (!member) {
      res.status(404).json({ error: 'Member profile not found.' });
      return;
    }

    const b = req.body as {
      dateOfBirth?: string;
      weddingAnniversary?: string;
      birthdayGreetingConsent?: boolean;
      anniversaryGreetingConsent?: boolean;
      showBirthdayPublic?: boolean;
      showAnniversaryPublic?: boolean;
    };

    const data: Record<string, unknown> = {};
    if (b.dateOfBirth) {
      const d = new Date(b.dateOfBirth);
      if (Number.isNaN(d.getTime())) { res.status(400).json({ error: 'Invalid dateOfBirth' }); return; }
      const existingDobIso = member.dateOfBirth ? member.dateOfBirth.toISOString().slice(0, 10) : null;
      if (d.toISOString().slice(0, 10) !== existingDobIso) {
        data.pendingDob = d;
        data.birthdayApprovalStatus = 'PENDING';
      }
    }
    if (b.weddingAnniversary) {
      const d = new Date(b.weddingAnniversary);
      if (Number.isNaN(d.getTime())) { res.status(400).json({ error: 'Invalid weddingAnniversary' }); return; }
      const existingAnnivIso = member.weddingAnniversary ? member.weddingAnniversary.toISOString().slice(0, 10) : null;
      if (d.toISOString().slice(0, 10) !== existingAnnivIso) {
        data.pendingAnniversary = d;
        data.anniversaryApprovalStatus = 'PENDING';
      }
    }
    if (b.birthdayGreetingConsent !== undefined) data.birthdayGreetingConsent = Boolean(b.birthdayGreetingConsent);
    if (b.anniversaryGreetingConsent !== undefined) data.anniversaryGreetingConsent = Boolean(b.anniversaryGreetingConsent);
    if (b.showBirthdayPublic !== undefined) data.showBirthdayPublic = Boolean(b.showBirthdayPublic);
    if (b.showAnniversaryPublic !== undefined) data.showAnniversaryPublic = Boolean(b.showAnniversaryPublic);

    const updated = await prisma.member.update({ where: { id: member.id }, data });
    res.json({ message: 'Preferences saved. Date changes are pending admin approval.', member: updated });
  } catch (err) {
    console.error('me/celebrations error:', err);
    res.status(500).json({ error: 'Failed to update celebration preferences.' });
  }
});

// Admin: list pending birthday/anniversary updates
router.get(
  '/pending-updates',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (_req: Request, res: Response) => {
    const pending = await prisma.member.findMany({
      where: {
        OR: [
          { birthdayApprovalStatus: 'PENDING' },
          { anniversaryApprovalStatus: 'PENDING' },
        ],
      },
      select: {
        id: true,
        memberCode: true,
        fullName: true,
        dateOfBirth: true,
        pendingDob: true,
        birthdayApprovalStatus: true,
        weddingAnniversary: true,
        pendingAnniversary: true,
        anniversaryApprovalStatus: true,
      },
    });
    res.json(pending);
  }
);

// Admin: approve or reject pending birthday/anniversary independently
router.patch(
  '/pending-updates/:memberId',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const memberId = Number(req.params.memberId);
      const { type, action } = req.body as { type?: 'BIRTHDAY' | 'ANNIVERSARY'; action?: 'APPROVE' | 'REJECT' };
      const member = await prisma.member.findUnique({ where: { id: memberId } });
      if (!member) { res.status(404).json({ error: 'Member not found' }); return; }

      const data: Record<string, unknown> = {};
      if (type === 'BIRTHDAY') {
        if (action === 'APPROVE' && member.pendingDob) {
          data.dateOfBirth = member.pendingDob;
          data.pendingDob = null;
          data.birthdayApprovalStatus = 'APPROVED';
        } else {
          data.pendingDob = null;
          data.birthdayApprovalStatus = 'REJECTED';
        }
      } else if (type === 'ANNIVERSARY') {
        if (action === 'APPROVE' && member.pendingAnniversary) {
          data.weddingAnniversary = member.pendingAnniversary;
          data.pendingAnniversary = null;
          data.anniversaryApprovalStatus = 'APPROVED';
        } else {
          data.pendingAnniversary = null;
          data.anniversaryApprovalStatus = 'REJECTED';
        }
      }

      const updated = await prisma.member.update({ where: { id: memberId }, data });
      await logActivity({
        userId: req.user?.userId,
        action: `${action}_${type}_UPDATE`,
        entity: 'Member',
        entityId: String(memberId),
        ipAddress: req.ip,
      });
      res.json(updated);
    } catch (err) {
      console.error('pending-updates PATCH error:', err);
      res.status(500).json({ error: 'Failed to process pending update.' });
    }
  }
);

// Admin: send birthday or anniversary greeting (prevents duplicate SENT per year)
router.post(
  '/greetings/send',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { memberId, occasionType, language = 'EN', message } = req.body as {
        memberId?: number;
        occasionType?: 'BIRTHDAY' | 'ANNIVERSARY';
        language?: 'EN' | 'TA';
        message?: string;
      };
      if (!memberId || !occasionType || !message?.trim()) {
        res.status(400).json({ error: 'memberId, occasionType, and message are required.' });
        return;
      }

      const member = await prisma.member.findUnique({ where: { id: Number(memberId) } });
      if (!member) { res.status(404).json({ error: 'Member not found.' }); return; }

      const year = new Date().getUTCFullYear();
      const existing = await prisma.greetingLog.findUnique({
        where: { memberId_occasionType_occasionYear: { memberId: member.id, occasionType, occasionYear: year } },
      });
      if (existing && existing.status === 'SENT') {
        res.status(409).json({ error: `${occasionType} greeting already sent to this member in ${year}.` });
        return;
      }

      const consented = occasionType === 'BIRTHDAY' ? member.birthdayGreetingConsent : member.anniversaryGreetingConsent;
      const canEmail = Boolean(consented && member.email && process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);
      const subject =
        occasionType === 'BIRTHDAY'
          ? language === 'TA' ? 'பிறந்தநாள் வாழ்த்துக்கள் - CSI முதலூர் ஆலயம்' : 'Happy Birthday Wishes - CSI Mudalur Church'
          : language === 'TA' ? 'திருமண நாள் வாழ்த்துக்கள் - CSI முதலூர் ஆலயம்' : 'Happy Wedding Anniversary - CSI Mudalur Church';

      let status = 'SENT';
      let errorMessage: string | null = null;
      const channel = canEmail ? 'EMAIL' : 'IN_APP';

      if (canEmail) {
        try {
          await sendCelebrationEmail(member.email!, subject, message.trim());
        } catch (e) {
          status = 'FAILED';
          errorMessage = e instanceof Error ? e.message : 'Email delivery failed';
        }
      }

      const log = await prisma.greetingLog.upsert({
        where: { memberId_occasionType_occasionYear: { memberId: member.id, occasionType, occasionYear: year } },
        update: { language, channel, status, message: message.trim(), errorMessage, sentAt: status === 'SENT' ? new Date() : null },
        create: { memberId: member.id, occasionType, occasionYear: year, language, channel, status, message: message.trim(), errorMessage, sentAt: status === 'SENT' ? new Date() : null },
      });

      res.status(status === 'SENT' ? 200 : 502).json(log);
    } catch (err) {
      console.error('greetings/send error:', err);
      res.status(500).json({ error: 'Failed to send greeting.' });
    }
  }
);

router.get(
  '/greetings/history',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    const logs = await prisma.greetingLog.findMany({
      where: authChurchId !== undefined ? { member: { churchId: authChurchId } } : undefined,
      include: { member: { select: { id: true, fullName: true, memberCode: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(logs);
  }
);

// Admin: send bulk church greeting for special occasions (Christmas, Easter, etc.)
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

router.get(
  '/greetings/bulk/preview',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const occasion = String(req.query.occasion || '').trim().toUpperCase().slice(0, 30);
      if (!occasion) {
        res.status(400).json({ error: 'Occasion is required.' });
        return;
      }

      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const year = new Date().getUTCFullYear();
      const members = await prisma.member.findMany({
        where: {
          ...(authChurchId !== undefined ? { churchId: authChurchId } : {}),
          status: 'ACTIVE',
          email: { not: null },
          birthdayGreetingConsent: true,
        },
        select: {
          id: true,
          memberCode: true,
          fullName: true,
          email: true,
          greetingLogs: {
            where: { occasionType: occasion, occasionYear: year },
            select: { status: true },
          },
        },
        orderBy: { fullName: 'asc' },
      });

      const eligible = members
        .filter((m) => {
          if (!m.email || !m.email.includes('@')) return false;
          const logStatus = m.greetingLogs[0]?.status;
          return logStatus !== 'SENT' && logStatus !== 'SENDING';
        })
        .map((m) => ({
          id: m.id,
          memberCode: m.memberCode,
          fullName: m.fullName,
          maskedEmail: maskEmail(m.email!),
        }));

      res.json({ occasion, year, totalEligible: eligible.length, recipients: eligible });
    } catch (err) {
      console.error('greetings/bulk/preview error:', err);
      res.status(500).json({ error: 'Failed to preview eligible recipients.' });
    }
  }
);

router.post(
  '/greetings/bulk',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const { occasion, language = 'EN', message, confirm, recipientMemberIds, posterUrl } = req.body as {
        occasion?: string;
        language?: 'EN' | 'TA';
        message?: string;
        confirm?: boolean;
        recipientMemberIds?: number[];
        posterUrl?: string;
      };
      if (confirm !== true) {
        res.status(400).json({ error: 'Explicit confirmation (confirm: true) is required before sending bulk greetings.' });
        return;
      }
      if (!occasion?.trim() || !message?.trim()) {
        res.status(400).json({ error: 'Occasion and message are required.' });
        return;
      }

      if (recipientMemberIds !== undefined) {
        if (
          !Array.isArray(recipientMemberIds) ||
          recipientMemberIds.length === 0 ||
          !recipientMemberIds.every((id) => typeof id === 'number' && Number.isInteger(id) && id > 0)
        ) {
          res.status(400).json({ error: 'recipientMemberIds must be a non-empty array of positive integer IDs.' });
          return;
        }
      }

      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const whereClause: Record<string, unknown> = {
        ...(authChurchId !== undefined ? { churchId: authChurchId } : {}),
        status: 'ACTIVE',
        email: { not: null },
        birthdayGreetingConsent: true,
      };
      if (recipientMemberIds !== undefined) {
        whereClause.id = { in: recipientMemberIds };
      }

      const members = await prisma.member.findMany({
        where: whereClause,
        select: { id: true, email: true },
      });

      const year = new Date().getUTCFullYear();
      const occasionKey = occasion.trim().toUpperCase().slice(0, 30);
      let sentCount = 0;
      let failedCount = 0;
      let skippedCount = 0;
      const subject = `${occasion.trim()} Greetings - CSI St. Michael & All Angels Church, Mudalur`;
      const brevoConfigured = Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);

      for (const m of members) {
        if (!m.email) continue;

        let claimed = false;
        try {
          await prisma.greetingLog.create({
            data: {
              memberId: m.id,
              occasionType: occasionKey,
              occasionYear: year,
              language,
              channel: 'EMAIL',
              status: 'SENDING',
              message: message.trim(),
              errorMessage: null,
              sentAt: null,
            },
          });
          claimed = true;
        } catch (err: unknown) {
          const code = (err as { code?: string })?.code;
          if (code !== 'P2002') throw err;
          const retryClaim = await prisma.greetingLog.updateMany({
            where: {
              memberId: m.id,
              occasionType: occasionKey,
              occasionYear: year,
              status: 'FAILED',
            },
            data: {
              status: 'SENDING',
              language,
              channel: 'EMAIL',
              message: message.trim(),
              errorMessage: null,
              sentAt: null,
            },
          });
          claimed = retryClaim.count === 1;
        }

        if (!claimed) {
          skippedCount++;
          continue;
        }

        let status = 'FAILED';
        let errorMessage: string | null = brevoConfigured ? null : 'Brevo email service not configured';
        if (brevoConfigured) {
          try {
            await sendCelebrationEmail(m.email, subject, message.trim(), posterUrl);
            status = 'SENT';
            sentCount++;
          } catch (e) {
            status = 'FAILED';
            errorMessage = e instanceof Error ? e.message : 'Email delivery failed';
            failedCount++;
          }
        } else {
          failedCount++;
        }

        await prisma.greetingLog.update({
          where: { memberId_occasionType_occasionYear: { memberId: m.id, occasionType: occasionKey, occasionYear: year } },
          data: {
            status,
            errorMessage,
            sentAt: status === 'SENT' ? new Date() : null,
          },
        });
      }

      await logActivity({
        userId: req.user?.userId,
        action: 'BULK_CHURCH_GREETING',
        entity: 'Greeting',
        details: `${occasionKey} (${language}): sent=${sentCount}, failed=${failedCount}, skipped=${skippedCount}`,
        ipAddress: req.ip,
      });

      let notifiedCount = 0;
      if (authChurchId) {
        notifiedCount = await notifyApprovedChurchMembers({
          churchId: authChurchId,
          category: 'GENERAL',
          title: `${occasion.trim()} Greetings`,
          message: message.trim(),
          dedupKey: `BULK_GREETING:${authChurchId}:${occasionKey}:${Date.now()}`,
        });
      }

      res.json({ occasion: occasionKey, sentCount, notifiedCount, failedCount, skippedCount });
    } catch (err) {
      console.error('greetings/bulk error:', err);
      res.status(500).json({ error: 'Failed to send bulk greeting.' });
    }
  }
);

// Admin / Pastor / Elder: upcoming birthdays & wedding anniversaries
router.get(
  '/birthdays',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (_req: Request, res: Response) => {
    try {
      const members = await prisma.member.findMany({
        where: { status: 'ACTIVE' },
        select: {
          id: true,
          memberCode: true,
          fullName: true,
          phone: true,
          email: true,
          dateOfBirth: true,
          weddingAnniversary: true,
          locality: true,
          village: true,
          family: { select: { id: true, familyName: true } },
        },
      });

      const now = new Date();
      const todayMonth = now.getMonth();
      const todayDate = now.getDate();

      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);

      const todaysBirthdays = members.filter(
        (m) => m.dateOfBirth && m.dateOfBirth.getMonth() === todayMonth && m.dateOfBirth.getDate() === todayDate
      );
      const tomorrowsBirthdays = members.filter(
        (m) => m.dateOfBirth && m.dateOfBirth.getMonth() === tomorrow.getMonth() && m.dateOfBirth.getDate() === tomorrow.getDate()
      );
      const monthBirthdays = members.filter(
        (m) => m.dateOfBirth && m.dateOfBirth.getMonth() === todayMonth
      );
      const monthAnniversaries = members.filter(
        (m) => m.weddingAnniversary && m.weddingAnniversary.getMonth() === todayMonth
      );

      res.json({
        todaysBirthdays,
        tomorrowsBirthdays,
        monthBirthdays,
        monthAnniversaries,
      });
    } catch (err) {
      console.error('pastoral/birthdays error:', err);
      res.status(500).json({ error: 'Failed to load birthday and anniversary data.' });
    }
  }
);

// Admin / Pastor / Elder: list pastoral home visits
router.get(
  '/visits',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const { status } = req.query as { status?: string };
      const visits = await prisma.pastoralVisit.findMany({
        where: {
          ...(status ? { status: status as 'PENDING' | 'SCHEDULED' | 'COMPLETED' | 'RESCHEDULED' } : {}),
          ...(authChurchId != null ? { churchId: authChurchId } : {}),
        },
        include: {
          family: { select: { id: true, familyName: true, familyCode: true } },
          member: { select: { id: true, fullName: true, memberCode: true, phone: true } },
        },
        orderBy: { visitDate: 'asc' },
      });
      res.json(visits);
    } catch (err) {
      console.error('pastoral/visits GET error:', err);
      res.status(500).json({ error: 'Failed to load pastoral visits.' });
    }
  }
);

// Admin / Pastor / Elder: create pastoral home visit
router.post(
  '/visits',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (
        req.body.churchId !== undefined &&
        req.body.churchId !== null &&
        authChurchId != null &&
        Number(req.body.churchId) !== authChurchId
      ) {
        res.status(403).json({ error: 'Cannot specify another churchId' });
        return;
      }

      const { familyId, memberId, assignedTo, visitDate, visitTime, purpose, notes } = req.body as {
        familyId?: number;
        memberId?: number;
        assignedTo?: string;
        visitDate?: string;
        visitTime?: string;
        purpose?: string;
        notes?: string;
      };

      if (!assignedTo?.trim() || !visitDate || !purpose?.trim()) {
        res.status(400).json({ error: 'assignedTo, visitDate, and purpose are required.' });
        return;
      }

      if (req.user?.role !== 'SUPER_ADMIN' && authChurchId == null) {
        res.status(403).json({ error: 'Authorized church could not be resolved.' });
        return;
      }

      if (memberId && authChurchId != null) {
        const targetMember = await prisma.member.findUnique({
          where: { id: Number(memberId) },
          select: { id: true, churchId: true, userId: true },
        });
        if (!targetMember) {
          res.status(404).json({ error: 'Member not found' });
          return;
        }
        const memberChurches = targetMember.userId
          ? await prisma.memberChurch.findMany({
            where: { userId: targetMember.userId },
            select: { churchId: true, approvalStatus: true, isActive: true },
          })
          : [];
        const isAuthorizedMember =
          memberChurches.length > 0
            ? memberChurches.some(
              (mc) => mc.churchId === authChurchId && mc.approvalStatus === 'APPROVED' && mc.isActive
            )
            : targetMember.churchId === authChurchId;
        if (!isAuthorizedMember) {
          res.status(403).json({ error: 'Member does not belong to this church' });
          return;
        }
      }

      if (familyId && authChurchId != null) {
        const targetFamily = await prisma.family.findUnique({
          where: { id: Number(familyId) },
          select: { id: true, churchId: true },
        });
        if (!targetFamily) {
          res.status(404).json({ error: 'Family not found' });
          return;
        }
        if (targetFamily.churchId !== authChurchId) {
          res.status(403).json({ error: 'Family does not belong to this church' });
          return;
        }
      }

      const visit = await prisma.pastoralVisit.create({
        data: {
          churchId: authChurchId ?? null,
          familyId: familyId ? Number(familyId) : null,
          memberId: memberId ? Number(memberId) : null,
          assignedTo: assignedTo.trim(),
          visitDate: new Date(visitDate),
          visitTime: visitTime?.trim() || null,
          purpose: purpose.trim(),
          notes: notes?.trim() || null,
          status: 'SCHEDULED',
        },
      });

      await logActivity({
        userId: req.user?.userId,
        action: 'CREATE_PASTORAL_VISIT',
        entity: 'PastoralVisit',
        entityId: String(visit.id),
        ipAddress: req.ip,
      });

      if (visit.churchId) {
        const visitMsg = [
          `Purpose: ${visit.purpose}`,
          `Date: ${visit.visitDate.toLocaleDateString('en-IN')}`,
          visit.visitTime ? `Time: ${visit.visitTime}` : '',
          `Assigned To: ${visit.assignedTo}`,
          visit.notes ? `Notes: ${visit.notes}` : '',
        ].filter(Boolean).join(' • ');
        if (visit.memberId) {
          const mem = await prisma.member.findUnique({ where: { id: visit.memberId }, select: { userId: true } });
          if (mem?.userId) {
            await notifyUserInChurch({
              churchId: visit.churchId,
              userId: mem.userId,
              category: 'PASTORAL',
              title: 'Pastoral Visit Scheduled',
              message: visitMsg,
              dedupKey: `PASTORAL_VISIT_SCHEDULED:${visit.id}`,
            });
          }
        } else if (visit.familyId) {
          const famMembers = await prisma.member.findMany({
            where: { familyId: visit.familyId, userId: { not: null } },
            select: { userId: true },
          });
          for (const fm of famMembers) {
            if (fm.userId) {
              await notifyUserInChurch({
                churchId: visit.churchId,
                userId: fm.userId,
                category: 'PASTORAL',
                title: 'Pastoral Visit Scheduled',
                message: visitMsg,
                dedupKey: `PASTORAL_VISIT_SCHEDULED:${visit.id}:${fm.userId}`,
              });
            }
          }
        }
      }

      res.status(201).json(visit);
    } catch (err) {
      console.error('pastoral/visits POST error:', err);
      res.status(500).json({ error: 'Failed to create pastoral visit.' });
    }
  }
);

// Admin / Pastor / Elder: update pastoral home visit status
router.patch(
  '/visits/:id',
  requireAuth, enforceTenantScope, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR', 'CHURCH_ELDER'),
  async (req: Request, res: Response) => {
    try {
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const id = Number(req.params.id);
      const existing = await prisma.pastoralVisit.findUnique({
        where: { id },
        select: { id: true, churchId: true },
      });
      if (!existing) {
        res.status(404).json({ error: 'Pastoral visit not found.' });
        return;
      }
      if (authChurchId != null && existing.churchId !== authChurchId) {
        res.status(403).json({ error: 'Cross-church access denied' });
        return;
      }
      const { status, notes } = req.body as {
        status?: 'PENDING' | 'SCHEDULED' | 'COMPLETED' | 'RESCHEDULED';
        notes?: string;
      };

      const visit = await prisma.pastoralVisit.update({
        where: { id },
        data: {
          ...(status ? { status } : {}),
          ...(notes !== undefined ? { notes } : {}),
          ...(status === 'COMPLETED'
            ? { completedBy: req.user?.fullName || 'Pastor/Admin', completedAt: new Date() }
            : {}),
        },
      });

      if (visit.memberId && visit.churchId) {
        const mem = await prisma.member.findUnique({ where: { id: visit.memberId }, select: { userId: true } });
        if (mem?.userId) {
          const label = String(status) === 'CANCELLED' ? 'Cancelled' : status === 'COMPLETED' ? 'Completed' : 'Updated';
          await notifyUserInChurch({
            churchId: visit.churchId,
            userId: mem.userId,
            category: 'PASTORAL',
            title: `Pastoral Visit ${label}`,
            message: `Your pastoral visit (${visit.purpose}) has been ${label.toLowerCase()}.`,
            dedupKey: `PASTORAL_VISIT_${label.toUpperCase()}:${visit.id}:${Date.now()}`,
          });
        }
      }

      res.json(visit);
    } catch (err) {
      console.error('pastoral/visits PATCH error:', err);
      res.status(500).json({ error: 'Failed to update pastoral visit.' });
    }
  }
);

// Member: list my pastoral home visits
router.get(
  '/my-visits',
  requireAuth,
  enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const userId = req.user?.userId;
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      if (!userId) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const member = await prisma.member.findFirst({
        where: { userId, ...(authChurchId ? { churchId: authChurchId } : {}) },
        select: { id: true, familyId: true },
      });
      if (!member) {
        res.json([]);
        return;
      }
      const visits = await prisma.pastoralVisit.findMany({
        where: {
          ...(authChurchId ? { churchId: authChurchId } : {}),
          OR: [
            { memberId: member.id },
            ...(member.familyId ? [{ familyId: member.familyId }] : []),
          ],
        },
        orderBy: { visitDate: 'desc' },
        take: 20,
      });
      res.json(visits);
    } catch (err) {
      console.error('pastoral/my-visits GET error:', err);
      res.status(500).json({ error: 'Failed to load your pastoral visits.' });
    }
  }
);

// Member: confirm pastoral visit was completed / prayed
router.post(
  '/visits/:id/member-confirm',
  requireAuth,
  enforceTenantScope,
  async (req: Request, res: Response) => {
    try {
      const userId = req.user?.userId;
      const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
      const id = Number(req.params.id);
      if (!userId || !Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid visit ID.' });
        return;
      }
      const member = await prisma.member.findFirst({
        where: { userId, ...(authChurchId ? { churchId: authChurchId } : {}) },
        select: { id: true },
      });
      const visit = await prisma.pastoralVisit.findUnique({ where: { id } });
      if (!member || !visit || visit.memberId !== member.id) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
      const updated = await prisma.pastoralVisit.update({
        where: { id },
        data: { status: 'COMPLETED' },
      });
      res.json(updated);
    } catch (err) {
      console.error('pastoral/visits member-confirm error:', err);
      res.status(500).json({ error: 'Failed to confirm pastoral visit.' });
    }
  }
);

router.post(
  '/qa/test-greeting',
  requireAuth,
  enforceTenantScope,
  requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'),
  async (req: Request, res: Response) => {
    if (process.env.ENABLE_QA_GREETING_TEST !== 'true' || process.env.RENDER_SERVICE_NAME === 'Mudalur_church') {
      res.status(404).json({ error: 'Not found.' });
      return;
    }

    const authChurchId = (req as Request & { authorizedChurchId?: number }).authorizedChurchId;
    if (authChurchId === undefined) {
      res.status(400).json({ error: 'X-Church-Id is required.' });
      return;
    }

    const { memberIds, occasionType, occasionYear } = req.body as {
      memberIds?: number[];
      occasionType?: 'BIRTHDAY' | 'ANNIVERSARY';
      occasionYear?: number;
    };

    if (
      !Array.isArray(memberIds) ||
      memberIds.length === 0 ||
      memberIds.length > 10 ||
      !memberIds.every((id) => typeof id === 'number' && Number.isInteger(id) && id > 0)
    ) {
      res.status(400).json({ error: 'memberIds must be a non-empty array of up to 10 positive integers.' });
      return;
    }
    if (occasionType !== 'BIRTHDAY' && occasionType !== 'ANNIVERSARY') {
      res.status(400).json({ error: 'occasionType must be BIRTHDAY or ANNIVERSARY.' });
      return;
    }

    const year = typeof occasionYear === 'number' && Number.isInteger(occasionYear) ? occasionYear : new Date().getUTCFullYear();
    const members = await prisma.member.findMany({
      where: {
        id: { in: memberIds },
        churchId: authChurchId,
        status: 'ACTIVE',
        userId: { not: null },
        isSyntheticQaTest: true,
      },
      select: { id: true, userId: true, churchId: true, fullName: true },
    });

    if (members.length === 0) {
      res.status(403).json({ error: 'No eligible synthetic QA members (isSyntheticQaTest=true) found in this church.' });
      return;
    }

    const approvedMemberships = await prisma.memberChurch.findMany({
      where: {
        churchId: authChurchId,
        userId: { in: members.map((m) => m.userId!).filter(Boolean) },
        approvalStatus: 'APPROVED',
        isActive: true,
      },
      select: { userId: true },
    });
    const approvedUserIds = new Set(approvedMemberships.map((mc) => mc.userId));

    const subject = occasionType === 'BIRTHDAY' ? 'Happy Birthday!' : 'Happy Wedding Anniversary!';
    const results = [];

    for (const m of members) {
      if (!m.userId || !m.churchId || !approvedUserIds.has(m.userId)) continue;
      const message =
        occasionType === 'BIRTHDAY'
          ? `Dear ${m.fullName}, wishing you a blessed and joyful Birthday!`
          : `Dear ${m.fullName}, wishing you a blessed Wedding Anniversary!`;

      let greetingLogCreated = false;
      try {
        await prisma.greetingLog.create({
          data: { memberId: m.id, occasionType, occasionYear: year, status: 'SENDING', message },
        });
        greetingLogCreated = true;
      } catch {
        results.push({ memberId: m.id, status: 'DUPLICATE_SKIPPED', greetingLogCreated: false, notificationCreated: false });
        continue;
      }

      let notificationCreated = false;
      try {
        await prisma.notification.create({
          data: {
            churchId: m.churchId,
            userId: m.userId,
            title: subject,
            message,
            category: occasionType,
            dedupKey: `${occasionType}:${year}:${m.id}`,
            channel: 'IN_APP',
            status: 'SENT',
          },
        });
        notificationCreated = true;
      } catch {
        // Ignore duplicate dedupKey
      }

      const pushRes = await sendPushToUser(m.userId, subject, message, {
        occasionType,
        occasionYear: year,
        churchId: m.churchId,
        memberId: m.id,
      });

      await prisma.greetingLog.update({
        where: { memberId_occasionType_occasionYear: { memberId: m.id, occasionType, occasionYear: year } },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          errorMessage: pushRes.attempted === 0 ? 'No active device token; delivered in-app.' : null,
        },
      });

      results.push({
        memberId: m.id,
        status: 'SENT',
        greetingLogCreated,
        notificationCreated,
        pushAttempted: pushRes.attempted,
        pushAccepted: pushRes.accepted,
        pushFailed: pushRes.failed,
      });
    }

    res.json({ occasionType, occasionYear: year, results });
  }
);

export default router;
