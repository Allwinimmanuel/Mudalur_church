import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { RoleType } from '@prisma/client';
import { requireAuth, requireRole, signSessionToken } from '../middleware/auth';
import { enforceTenantScope } from '../middleware/churchAuth';
import { notifyChurchAdminsAndPastors } from '../lib/notificationService';
import { sendInvitationEmail, isEmailConfigured } from '../lib/emailService';
import { generateEmailOtpCode, hashEmailOtp, sendOtpEmail, verifyEmailOtpHash } from '../utils/emailOtp';
import { normalizePhoneNumber } from '../services/sms.service';

export function resolveInvitationFrontendBase(reqOrigin?: string | null): string {
  const configured = [
    ...(process.env.FRONTEND_URL || '').split(','),
    ...(process.env.CORS_ORIGIN || '').split(','),
  ]
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const fallback = configured[0] || 'http://localhost:3000';
  const cleanOrigin = reqOrigin?.trim().replace(/\/+$/, '') || '';
  if (!cleanOrigin || !/^https?:\/\//i.test(cleanOrigin)) {
    return fallback;
  }

  const isQaEnv =
    process.env.APP_ENV === 'qa' ||
    process.env.RENDER_SERVICE_NAME?.includes('qa') ||
    process.env.RENDER_EXTERNAL_URL?.includes('qa') ||
    fallback.includes('qa');

  const isProdOrigin = cleanOrigin === 'https://mudalur-church.vercel.app';
  const isQaPreviewOrigin =
    /^https:\/\/mudalur-church-[a-z0-9-]+\.vercel\.app$/i.test(cleanOrigin) ||
    /^https:\/\/[a-z0-9-]+-church2026s-projects\.vercel\.app$/i.test(cleanOrigin);
  const isLocalOrigin = /^http:\/\/localhost:\d+$/i.test(cleanOrigin);

  if (isQaEnv && isProdOrigin) {
    return fallback;
  }
  if (configured.includes(cleanOrigin) || isQaPreviewOrigin || (!isQaEnv && isProdOrigin) || isLocalOrigin) {
    return cleanOrigin;
  }
  return fallback;
}

async function ensurePendingChurchMembership(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  userId: number,
  churchId: number
) {
  const existingMembership = await tx.memberChurch.findUnique({
    where: { userId_churchId: { userId, churchId } },
  });
  if (existingMembership) {
    return existingMembership;
  }
  const activeCount = await tx.memberChurch.count({
    where: { userId, isActive: true },
  });
  return tx.memberChurch.create({
    data: {
      userId,
      churchId,
      membershipType: activeCount === 0 ? 'PRIMARY' : 'SECONDARY',
      approvalStatus: 'PENDING',
      isActive: true,
    },
  });
}

const router = Router();
const MANAGE_ROLES = ['SUPER_ADMIN', 'CHURCH_ADMIN'] as const;

function getChurchId(req: Request): number {
  return (req as Request & { authorizedChurchId?: number }).authorizedChurchId || 1;
}

function getUserId(req: Request): number {
  const u = (req as Request & { user?: { id?: number; userId?: number } }).user;
  return u?.id || u?.userId || 1;
}

router.get('/', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const invitations = await prisma.churchInvitation.findMany({
      where: { churchId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ invitations });
  } catch (err) {
    console.error('list invitations error:', err);
    res.status(500).json({ error: 'Failed to load invitations' });
  }
});

router.post('/', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const createdBy = getUserId(req);
    const invitedEmail = req.body?.invitedEmail ? String(req.body.invitedEmail).trim() : null;
    const invitedName = req.body?.invitedName ? String(req.body.invitedName).trim() : null;
    const days = Math.min(90, Math.max(1, Number(req.body?.expiresInDays) || 7));
    const expiresAt = new Date(Date.now() + days * 86400000);
    const code = crypto.randomBytes(6).toString('hex').toUpperCase();

    const invitation = await prisma.churchInvitation.create({
      data: { churchId, code, invitedEmail, invitedName, expiresAt, createdBy },
    });
    let finalInv = invitation;
    if (invitedEmail && invitedEmail.includes('@')) {
      const church = await prisma.church.findUnique({ where: { id: churchId }, select: { name: true, churchCode: true } });
      const frontendBase = resolveInvitationFrontendBase(req.get('origin'));
      const emailRes = await sendInvitationEmail({
        to: invitedEmail,
        memberName: invitedName || invitedEmail,
        churchName: church?.name || 'Church Connect',
        churchCode: church?.churchCode || `CH${String(churchId).padStart(3, '0')}`,
        inviteUrl: `${frontendBase}/join?code=${code}`,
        expiresAt,
      }).catch(() => ({ sent: false }));
      if (emailRes.sent) {
        finalInv = await prisma.churchInvitation.update({ where: { id: invitation.id }, data: { status: 'SENT' } });
      }
    }
    res.status(201).json({ ...finalInv, invitePath: `/join?code=${code}` });
  } catch (err) {
    console.error('create invitation error:', err);
    res.status(500).json({ error: 'Failed to create invitation' });
  }
});

// Bulk invite members belonging ONLY to the authenticated church
router.post('/bulk', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const createdBy = getUserId(req);
    const memberIds: number[] = Array.isArray(req.body?.memberIds)
      ? req.body.memberIds.map((id: unknown) => Number(id)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];
    if (memberIds.length === 0) {
      res.status(400).json({ error: 'Select at least one member to invite.' });
      return;
    }

    const userRole = (req as Request & { user?: { role?: string } }).user?.role;
    const members = await prisma.member.findMany({
      where: userRole === 'SUPER_ADMIN'
        ? { id: { in: memberIds }, OR: [{ churchId }, { churchId: null }] }
        : { id: { in: memberIds }, churchId },
      select: { id: true, fullName: true, email: true, phone: true },
    });
    if (members.length === 0) {
      res.status(404).json({ error: 'No matching members found in your church.' });
      return;
    }

    const days = Math.min(90, Math.max(1, Number(req.body?.expiresInDays) || 7));
    const expiresAt = new Date(Date.now() + days * 86400000);

    const created: Array<Record<string, unknown>> = [];
    const skippedAlreadyInvited: Array<{ id: number; fullName: string; reason: string }> = [];

    const activeInvites = await prisma.churchInvitation.findMany({
      where: {
        churchId,
        status: { in: ['PENDING', 'SENT', 'SHARED', 'ACCEPTED'] },
        expiresAt: { gt: new Date() },
      },
      select: { invitedEmail: true },
    });
    const invitedKeys = new Set(activeInvites.map((i) => String(i.invitedEmail || '').toLowerCase()).filter(Boolean));

    for (const m of members) {
      const keyEmail = String(m.email || '').toLowerCase();
      const keyPhone = String(m.phone || '').toLowerCase();
      if ((keyEmail && invitedKeys.has(keyEmail)) || (keyPhone && invitedKeys.has(keyPhone))) {
        skippedAlreadyInvited.push({ id: m.id, fullName: m.fullName, reason: 'Already invite sent' });
        continue;
      }
      const code = crypto.randomBytes(6).toString('hex').toUpperCase();
      const inv = await prisma.churchInvitation.create({
        data: {
          churchId,
          code,
          invitedName: m.fullName,
          invitedEmail: m.email || m.phone || null,
          expiresAt,
          createdBy,
        },
      });
      let finalInv = inv;
      if (m.email && m.email.includes('@')) {
        const church = await prisma.church.findUnique({ where: { id: churchId }, select: { name: true, churchCode: true } });
        const frontendBase = resolveInvitationFrontendBase(req.get('origin'));
        const emailRes = await sendInvitationEmail({
          to: m.email,
          memberName: m.fullName,
          churchName: church?.name || 'Church Connect',
          churchCode: church?.churchCode || `CH${String(churchId).padStart(3, '0')}`,
          inviteUrl: `${frontendBase}/join?code=${code}`,
          expiresAt,
        }).catch(() => ({ sent: false }));
        if (emailRes.sent) {
          finalInv = await prisma.churchInvitation.update({ where: { id: inv.id }, data: { status: 'SENT' } });
        }
      }
      if (keyEmail) invitedKeys.add(keyEmail);
      if (keyPhone) invitedKeys.add(keyPhone);
      created.push({ ...finalInv, invitePath: `/join?code=${code}`, phone: m.phone });
    }

    res.status(201).json({
      invitations: created,
      skippedAlreadyInvited,
      message: created.length === 0 && skippedAlreadyInvited.length > 0
        ? 'Already invite sent for selected member(s).'
        : `Created ${created.length} invitation(s)${skippedAlreadyInvited.length ? `, skipped ${skippedAlreadyInvited.length} already invited` : ''}.`,
    });
  } catch (err) {
    console.error('bulk invite error:', err);
    res.status(500).json({ error: 'Failed to create bulk invitations' });
  }
});

// Mark invitation as SENT / SHARED
router.patch('/:id/share', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchInvitation.findFirst({ where: { id, churchId } });
    if (!existing) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    const updated = await prisma.churchInvitation.update({
      where: { id },
      data: { status: 'SHARED' },
    });
    res.json(updated);
  } catch (err) {
    console.error('share invitation error:', err);
    res.status(500).json({ error: 'Failed to update invitation status' });
  }
});

// Revoke invitation
router.patch('/:id/revoke', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const id = Number(req.params.id);
    const existing = await prisma.churchInvitation.findFirst({ where: { id, churchId } });
    if (!existing) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    const updated = await prisma.churchInvitation.update({
      where: { id },
      data: { status: 'REVOKED' },
    });
    res.json(updated);
  } catch (err) {
    console.error('revoke invitation error:', err);
    res.status(500).json({ error: 'Failed to revoke invitation' });
  }
});

// Manual Add & Invite: create/reuse member under authenticated church + generate invitation
router.post('/manual-add-invite', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const createdBy = getUserId(req);
    const fullName = String(req.body?.fullName || '').trim();
    const phone = normalizePhoneNumber(String(req.body?.phone || '').trim());
    const email = String(req.body?.email || '').trim().toLowerCase();
    const rawGender = req.body?.gender ? String(req.body.gender).trim().toUpperCase() : '';
    const gender = (['MALE', 'FEMALE', 'OTHER'].includes(rawGender) ? rawGender : null) as 'MALE' | 'FEMALE' | 'OTHER' | null;
    const address = req.body?.address ? String(req.body.address).trim() : null;

    if (!fullName || !phone || !email) {
      res.status(400).json({ error: 'Full Name, Phone Number, and Email Address are required.' });
      return;
    }

    let member = await prisma.member.findFirst({
      where: { churchId, OR: [{ phone }, { email }] },
    });
    let reused = false;
    if (member) {
      reused = true;
      const existingInvite = await prisma.churchInvitation.findFirst({
        where: {
          churchId,
          status: { in: ['PENDING', 'SENT', 'SHARED', 'ACCEPTED'] },
          expiresAt: { gt: new Date() },
          OR: [
            ...(member.email ? [{ invitedEmail: member.email }] : []),
            ...(member.phone ? [{ invitedEmail: member.phone }] : []),
          ],
        },
      });
      if (existingInvite) {
        res.status(409).json({ error: 'Already invite sent for this member (duplicate phone or email).' });
        return;
      }
    } else {
      const memberCode = `MEM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      member = await prisma.member.create({
        data: { churchId, memberCode, fullName, phone, email, gender, address, status: 'ACTIVE' },
      });
    }

    const code = crypto.randomBytes(6).toString('hex').toUpperCase();
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    let invitation = await prisma.churchInvitation.create({
      data: {
        churchId,
        code,
        invitedName: member.fullName,
        invitedEmail: member.email || member.phone || null,
        expiresAt,
        createdBy,
      },
    });

    let emailSent = false;
    let emailError: string | undefined;
    if (member.email && member.email.includes('@')) {
      const church = await prisma.church.findUnique({ where: { id: churchId }, select: { name: true, churchCode: true } });
      const frontendBase = resolveInvitationFrontendBase(req.get('origin'));
      const emailRes = await sendInvitationEmail({
        to: member.email,
        memberName: member.fullName,
        churchName: church?.name || 'Church Connect',
        churchCode: church?.churchCode || `CH${String(churchId).padStart(3, '0')}`,
        inviteUrl: `${frontendBase}/join?code=${code}`,
        expiresAt,
      }).catch((err: unknown) => {
        console.error('[InviteEmail] manual-add-invite error:', err);
        return { sent: false, reason: err instanceof Error ? err.message : 'Email send threw error' };
      });
      emailSent = emailRes.sent;
      emailError = emailRes.reason;
      if (emailRes.sent) {
        invitation = await prisma.churchInvitation.update({ where: { id: invitation.id }, data: { status: 'SENT' } });
      }
    }

    res.status(201).json({
      member,
      reused,
      emailSent,
      emailError,
      invitation: { ...invitation, invitePath: `/join?code=${code}` },
    });
  } catch (err) {
    console.error('manual-add-invite error:', err);
    res.status(500).json({ error: 'Failed to add and invite member.' });
  }
});

// Import validated members under authenticated church
router.post('/import-members', requireAuth, enforceTenantScope, requireRole(...MANAGE_ROLES), async (req: Request, res: Response) => {
  try {
    const churchId = getChurchId(req);
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'No valid rows provided for import.' });
      return;
    }

    const importedMembers: Array<{ id: number; fullName: string; phone: string | null; email: string | null }> = [];
    const skippedDuplicates: Array<{ fullName: string; phone: string; reason: string }> = [];

    for (const r of rows) {
      const fullName = String(r?.fullName || '').trim();
      const phone = String(r?.phone || '').trim();
      const email = String(r?.email || '').trim();
      if (!fullName || !phone || !email) continue;

      const existing = await prisma.member.findFirst({
        where: { churchId, OR: [{ phone }, { email }] },
      });
      if (existing) {
        skippedDuplicates.push({ fullName, phone, reason: 'Duplicate phone or email in this church' });
        continue;
      }

      const rawG = r?.gender ? String(r.gender).trim().toUpperCase() : '';
      const parsedG = (['MALE', 'FEMALE', 'OTHER'].includes(rawG) ? rawG : null) as 'MALE' | 'FEMALE' | 'OTHER' | null;
      const memberCode = `MEM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const created = await prisma.member.create({
        data: {
          churchId,
          memberCode,
          fullName,
          phone,
          email,
          gender: parsedG,
          address: r?.address ? String(r.address).trim() : null,
          status: 'ACTIVE',
        },
        select: { id: true, fullName: true, phone: true, email: true },
      });
      importedMembers.push(created);
    }

    res.status(201).json({ importedMembers, skippedDuplicates });
  } catch (err) {
    console.error('import-members error:', err);
    res.status(500).json({ error: 'Failed to import members.' });
  }
});

router.get('/lookup/:code', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const inv = await prisma.churchInvitation.findUnique({ where: { code } });
    if (!inv) {
      res.status(404).json({ error: 'Invitation is invalid, revoked, or expired.' });
      return;
    }
    if (inv.status === 'ACCEPTED') {
      const church = await prisma.church.findUnique({
        where: { id: inv.churchId },
        select: { id: true, churchCode: true, name: true, city: true, district: true, state: true, logoUrl: true },
      });
      res.status(409).json({
        valid: false,
        alreadyAccepted: true,
        status: inv.status,
        invitedName: inv.invitedName,
        church,
        error: 'This invitation has already been accepted. Please sign in to check your membership status.',
      });
      return;
    }
    if ((inv.status !== 'PENDING' && inv.status !== 'SENT' && inv.status !== 'SHARED') || inv.expiresAt < new Date()) {
      res.status(404).json({ error: 'Invitation is invalid, revoked, or expired.' });
      return;
    }
    const [church, inviter] = await Promise.all([
      prisma.church.findUnique({
        where: { id: inv.churchId },
        select: { id: true, churchCode: true, name: true, city: true, district: true, state: true, logoUrl: true },
      }),
      inv.createdBy
        ? prisma.user.findUnique({ where: { id: inv.createdBy }, select: { fullName: true } })
        : Promise.resolve(null),
    ]);
    res.json({
      valid: true,
      code: inv.code,
      status: inv.status,
      invitedName: inv.invitedName,
      inviterName: inviter?.fullName || null,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
      church,
    });
  } catch (err) {
    console.error('lookup invitation error:', err);
    res.status(500).json({ error: 'Failed to lookup invitation' });
  }
});

router.post('/accept/:code', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const code = String(req.params.code || '').trim().toUpperCase();
    const inv = await prisma.churchInvitation.findUnique({ where: { code } });
    if (!inv || (inv.status !== 'PENDING' && inv.status !== 'SENT' && inv.status !== 'SHARED') || inv.expiresAt < new Date()) {
      res.status(400).json({ error: 'Invitation is invalid, revoked, already used, or expired.' });
      return;
    }

    if (inv.invitedEmail && inv.invitedEmail.includes('@')) {
      const currentMember = await prisma.member.findFirst({ where: { userId } });
      if (!currentMember?.email || currentMember.email.trim().toLowerCase() !== inv.invitedEmail.trim().toLowerCase()) {
        res.status(409).json({
          error: 'This invitation belongs to a different member account. Please sign in with the invited email.',
        });
        return;
      }
    }

    const membership = await prisma.$transaction(async (tx) => {
      const createdMembership = await ensurePendingChurchMembership(tx, userId, inv.churchId);

      const claimed = await tx.churchInvitation.updateMany({
        where: {
          id: inv.id,
          status: { in: ['PENDING', 'SENT', 'SHARED'] },
          expiresAt: { gte: new Date() },
        },
        data: { status: 'ACCEPTED', acceptedByUserId: userId },
      });
      if (claimed.count !== 1) {
        throw new Error('INVITATION_ALREADY_CLAIMED');
      }
      return createdMembership;
    });

    await notifyChurchAdminsAndPastors({
      churchId: inv.churchId,
      category: 'GENERAL',
      title: 'New Membership Request via Invitation',
      message: `A member accepted invitation ${inv.code} and is awaiting approval.`,
      dedupKey: `INVITE_ACCEPTED:${inv.id}:${userId}`,
    });

    res.status(201).json({ accepted: true, membership });
  } catch (err) {
    console.error('accept invitation error:', err);
    res.status(500).json({ error: 'Failed to accept invitation' });
  }
});

// Send Email OTP specifically for an invitation (enforces invitedEmail if present)
router.post('/:code/send-email-otp', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const { email } = req.body as { email?: string };
    const normalizedEmail = email?.trim().toLowerCase() || '';

    const inv = await prisma.churchInvitation.findUnique({ where: { code } });
    if (!inv || (inv.status !== 'PENDING' && inv.status !== 'SENT' && inv.status !== 'SHARED') || inv.expiresAt < new Date()) {
      res.status(404).json({ error: 'Invitation is invalid, revoked, already used, or expired.' });
      return;
    }

    if (inv.invitedEmail && inv.invitedEmail.trim().toLowerCase() !== normalizedEmail) {
      res.status(403).json({ error: 'Email does not match the invited email address for this invitation.' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const recentOtp = await prisma.otpVerification.findFirst({
      where: { email: normalizedEmail },
      orderBy: { createdAt: 'desc' },
    });
    if (recentOtp && Date.now() - recentOtp.createdAt.getTime() < 60 * 1000) {
      res.status(429).json({ error: 'Please wait 60 seconds before requesting another OTP.' });
      return;
    }

    await prisma.otpVerification.updateMany({
      where: { email: normalizedEmail, verified: false },
      data: { verified: true },
    });

    const otp = generateEmailOtpCode();
    const otpHash = hashEmailOtp(normalizedEmail, otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.otpVerification.create({
      data: { email: normalizedEmail, otpHash, expiresAt },
    });

    if (process.env.NODE_ENV !== 'test') {
      await sendOtpEmail(normalizedEmail, otp);
    }

    res.json({ message: 'Verification code sent to your email address.' });
  } catch (err) {
    console.error('invitation send-email-otp error:', err);
    res.status(500).json({ error: 'Failed to send verification email.' });
  }
});

// Complete Invitation Join: Email OTP + Phone OTP -> Existing/New Member -> PENDING MemberChurch
router.post('/complete-join/:code', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const { email, emailOtp, phone, phoneOtp, fullName } = req.body as {
      email?: string;
      emailOtp?: string;
      phone?: string;
      phoneOtp?: string;
      fullName?: string;
    };

    const normalizedEmail = email?.trim().toLowerCase() || '';
    const normalizedPhone = normalizePhoneNumber(phone || '');
    const cleanEmailOtp = emailOtp?.trim() || '';
    const cleanPhoneOtp = phoneOtp?.trim() || '';

    if (!normalizedEmail || !/^\d{6}$/.test(cleanEmailOtp)) {
      res.status(400).json({ error: 'Valid email and 6-digit email OTP are required.' });
      return;
    }

    const inv = await prisma.churchInvitation.findUnique({ where: { code } });
    if (!inv || (inv.status !== 'PENDING' && inv.status !== 'SENT' && inv.status !== 'SHARED') || inv.expiresAt < new Date()) {
      res.status(400).json({ error: 'Invitation is invalid, revoked, already used, or expired.' });
      return;
    }

    if (inv.invitedEmail && inv.invitedEmail.trim().toLowerCase() !== normalizedEmail) {
      res.status(403).json({ error: 'Email does not match the invited email address.' });
      return;
    }

    // Verify Email OTP
    const emailRecord = await prisma.otpVerification.findFirst({
      where: { email: normalizedEmail, verified: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!emailRecord) {
      res.status(400).json({ error: 'Email OTP expired or not found. Please request a new OTP.' });
      return;
    }
    if (emailRecord.attempts >= 5) {
      res.status(429).json({ error: 'Maximum email OTP attempts exceeded.' });
      return;
    }
    if (!verifyEmailOtpHash(normalizedEmail, cleanEmailOtp, emailRecord.otpHash)) {
      await prisma.otpVerification.update({ where: { id: emailRecord.id }, data: { attempts: { increment: 1 } } });
      res.status(400).json({ error: 'Invalid email OTP code.' });
      return;
    }

    // Verify Phone OTP only if provided
    let phoneRecord: { id: number } | null = null;
    if (normalizedPhone && /^\d{6}$/.test(cleanPhoneOtp)) {
      const foundPhoneRecord = await prisma.otpVerification.findFirst({
        where: { phone: normalizedPhone, verified: false, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
      });
      if (!foundPhoneRecord) {
        res.status(400).json({ error: 'SMS OTP expired or not found. Please request a new OTP.' });
        return;
      }
      if (foundPhoneRecord.attempts >= 5) {
        res.status(429).json({ error: 'Maximum SMS OTP attempts exceeded.' });
        return;
      }
      if (!verifyEmailOtpHash(normalizedPhone, cleanPhoneOtp, foundPhoneRecord.otpHash)) {
        await prisma.otpVerification.update({ where: { id: foundPhoneRecord.id }, data: { attempts: { increment: 1 } } });
        res.status(400).json({ error: 'Invalid SMS OTP code.' });
        return;
      }
      phoneRecord = foundPhoneRecord;
    }

    class ConflictError extends Error {
      constructor(message: string) {
        super(message);
        this.name = 'ConflictError';
      }
    }

    const { existingUser, membership, isNewMember } = await prisma.$transaction(async (tx) => {
      // Mark both OTPs as verified (prevent reuse)
      await tx.otpVerification.updateMany({
        where: { id: { in: phoneRecord ? [emailRecord.id, phoneRecord.id] : [emailRecord.id] } },
        data: { verified: true },
      });

      const phoneUser = normalizedPhone
        ? await tx.user.findFirst({
            where: { phone: normalizedPhone },
            include: { role: true },
          })
        : null;
      const emailMember = await tx.member.findFirst({
        where: { email: normalizedEmail },
      });

      let resolvedUser: NonNullable<typeof phoneUser> | null = null;
      const invitedMembers = inv.invitedEmail
        ? await tx.member.findMany({
            where: { email: inv.invitedEmail.trim().toLowerCase() },
            take: 2,
          })
        : [];
      if (invitedMembers.length > 1) {
        throw new ConflictError('Multiple member records match this email. Please contact your Church Admin.');
      }
      let resolvedMember: typeof emailMember = invitedMembers[0] ?? null;
      let createdNewMember = false;

      if (resolvedMember) {
        if (resolvedMember.userId) {
          if (phoneUser && phoneUser.id !== resolvedMember.userId) {
            throw new ConflictError('Submitted phone number belongs to a different user account.');
          }
          if (emailMember?.userId && emailMember.userId !== resolvedMember.userId) {
            throw new ConflictError('Submitted email belongs to a different user account.');
          }
          resolvedUser = await tx.user.findUnique({
            where: { id: resolvedMember.userId },
            include: { role: true },
          });
        } else {
          if (emailMember?.userId && phoneUser && emailMember.userId !== phoneUser.id) {
            throw new ConflictError('Submitted email and phone belong to different user accounts.');
          }
          const matchedUserId = phoneUser?.id ?? emailMember?.userId ?? null;
          if (matchedUserId) {
            const linkedMember = await tx.member.findFirst({
              where: { userId: matchedUserId },
            });
            if (linkedMember && linkedMember.id !== resolvedMember.id) {
              throw new ConflictError('Submitted phone or email is already linked to another member account.');
            }
            resolvedUser = phoneUser ?? (await tx.user.findUnique({
              where: { id: matchedUserId },
              include: { role: true },
            }));
          }
        }
      } else {
        if (emailMember?.userId && phoneUser && emailMember.userId !== phoneUser.id) {
          throw new ConflictError('Submitted email and phone belong to different user accounts.');
        }
        resolvedMember = emailMember ?? (await tx.member.findFirst({ where: { phone: normalizedPhone } }));
        if (resolvedMember?.userId && phoneUser && resolvedMember.userId !== phoneUser.id) {
          throw new ConflictError('Submitted phone number belongs to a different user account.');
        }
        const matchedUserId = resolvedMember?.userId ?? phoneUser?.id ?? null;
        if (matchedUserId) {
          resolvedUser = phoneUser ?? (await tx.user.findUnique({
            where: { id: matchedUserId },
            include: { role: true },
          }));
        }
      }

      if (!resolvedUser) {
        createdNewMember = true;
        const memberRole = await tx.userRole.upsert({
          where: { name: RoleType.CHURCH_MEMBER },
          update: {},
          create: { name: RoleType.CHURCH_MEMBER, description: 'Church Member' },
        });
        const resolvedName = fullName?.trim() || inv.invitedName || resolvedMember?.fullName || normalizedEmail.split('@')[0];
        const emailHash = crypto.createHash('sha256').update(normalizedEmail).digest('hex').slice(0, 14);
        const safePhone = normalizedPhone || resolvedMember?.phone || `em_${emailHash}`;
        resolvedUser = await tx.user.create({
          data: {
            phone: safePhone,
            fullName: resolvedName,
            roleId: memberRole.id,
            isActive: true,
            lastLoginAt: new Date(),
          },
          include: { role: true },
        });
      } else {
        await tx.user.update({
          where: { id: resolvedUser.id },
          data: { lastLoginAt: new Date() },
        });
      }

      if (!resolvedMember) {
        const memberCode = `MEM-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
        resolvedMember = await tx.member.create({
          data: {
            memberCode,
            userId: resolvedUser.id,
            fullName: resolvedUser.fullName,
            email: normalizedEmail,
            phone: normalizedPhone,
            status: 'ACTIVE',
          },
        });
      } else if (!resolvedMember.userId) {
        resolvedMember = await tx.member.update({
          where: { id: resolvedMember.id },
          data: { userId: resolvedUser.id },
        });
      }

      const createdMembership = await ensurePendingChurchMembership(tx, resolvedUser.id, inv.churchId);

      const claimed = await tx.churchInvitation.updateMany({
        where: {
          id: inv.id,
          status: { in: ['PENDING', 'SENT', 'SHARED'] },
          expiresAt: { gte: new Date() },
        },
        data: { status: 'ACCEPTED', acceptedByUserId: resolvedUser.id },
      });
      if (claimed.count !== 1) {
        throw new ConflictError('Invitation has already been accepted or is no longer valid.');
      }

      return { existingUser: resolvedUser, membership: createdMembership, isNewMember: createdNewMember };
    });

    await notifyChurchAdminsAndPastors({
      churchId: inv.churchId,
      category: 'GENERAL',
      title: 'New Membership Request via Invitation',
      message: `${existingUser.fullName} accepted invitation ${inv.code} and is awaiting approval.`,
      dedupKey: `INVITE_COMPLETE:${inv.id}:${existingUser.id}`,
    });

    const token = signSessionToken({
      userId: existingUser.id,
      phone: existingUser.phone,
      fullName: existingUser.fullName,
      role: existingUser.role.name,
    });

    res.status(201).json({
      accepted: true,
      isNewMember,
      membership,
      token,
      user: {
        id: existingUser.id,
        phone: existingUser.phone,
        fullName: existingUser.fullName,
        role: existingUser.role.name,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'ConflictError') {
      res.status(409).json({ error: err.message });
      return;
    }
    console.error('complete-join error:', err);
    res.status(500).json({ error: 'Failed to complete invitation join.' });
  }
});

export default router;
