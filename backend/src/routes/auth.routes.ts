import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole, signSessionToken } from '../middleware/auth';
import { logActivity } from '../utils/audit';
import { verifyFirebaseIdToken } from '../lib/firebaseAdmin';
import { generateEmailOtpCode, hashEmailOtp, sendOtpEmail, verifyEmailOtpHash, verifySmtpConnection } from '../utils/emailOtp';
import { generateSmsOtpCode, getTestSmsOtp, normalizePhoneNumber, sendSmsOtp } from '../services/sms.service';

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: { error: 'Too many OTP requests. Please try again after 10 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.length === 10) return `+91${cleaned}`;
  return `+${cleaned}`;
}

async function findOrCreateUser(phone: string, fullName?: string, firebaseUid?: string) {
  let user = await prisma.user.findUnique({
    where: { phone },
    include: { role: true, member: { include: { anniversary: true } } },
  });

  if (!user) {
    const memberRole = await prisma.userRole.upsert({
      where: { name: 'CHURCH_MEMBER' },
      update: {},
      create: { name: 'CHURCH_MEMBER', description: 'Registered Church Member' },
    });

    user = await prisma.user.create({
      data: {
        phone,
        fullName: fullName?.trim() || 'Church Member',
        roleId: memberRole.id,
        isVerified: true,
        lastLoginAt: new Date(),
      },
      include: { role: true, member: { include: { anniversary: true } } },
    });
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, lastLoginAt: new Date() },
      include: { role: true, member: { include: { anniversary: true } } },
    });
  }

  return user;
}

// ─── Database-Backed Admin Login ────────────────────────────────────────────

router.post('/admin/login', async (req: Request, res: Response) => {
  try {
    const bcrypt = require('bcryptjs');
    const { username, password } = req.body as { username?: string; password?: string };
    const cleanUser = username?.trim() || '';

    if (!cleanUser || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    let adminUser = await prisma.user.findFirst({
      where: {
        OR: [{ phone: cleanUser }, { fullName: cleanUser }],
      },
      include: { role: true, member: { include: { anniversary: true } } },
    });

    if (!adminUser && cleanUser.toLowerCase() === 'superadmin') {
      adminUser = await prisma.user.findFirst({
        where: { role: { name: 'SUPER_ADMIN' } },
        include: { role: true, member: { include: { anniversary: true } } },
      });
    }

    if (!adminUser || !adminUser.passwordHash) {
      console.warn('[admin/login] 401 user not found or no hash:', { cleanUser, found: Boolean(adminUser) });
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    if (!['SUPER_ADMIN', 'CHURCH_ADMIN'].includes(adminUser.role.name)) {
      res.status(403).json({ error: 'Insufficient permissions for admin login.' });
      return;
    }

    if (!adminUser.isActive || !adminUser.isVerified) {
      res.status(403).json({ error: 'Admin account is inactive or unverified.' });
      return;
    }

    const validPassword = await bcrypt.compare(password, adminUser.passwordHash);
    if (!validPassword) {
      console.warn('[admin/login] 401 password mismatch:', { cleanUser, userId: adminUser.id });
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    await prisma.user.update({
      where: { id: adminUser.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signSessionToken({
      userId: adminUser.id,
      phone: adminUser.phone,
      role: adminUser.role.name,
      fullName: adminUser.fullName,
    });

    await logActivity({
      userId: adminUser.id,
      action: 'LOGIN_ADMIN',
      entity: 'User',
      entityId: adminUser.id,
      ipAddress: req.ip,
    });

    const churchAssignment = adminUser.role.name === 'CHURCH_ADMIN'
      ? await prisma.memberChurch.findFirst({
          where: { userId: adminUser.id, isActive: true, approvalStatus: 'APPROVED' },
        })
      : null;

    const assignedChurch = churchAssignment
      ? await prisma.church.findUnique({
          where: { id: churchAssignment.churchId },
          select: { id: true, churchCode: true, name: true },
        })
      : null;

    const assignedChurchId = assignedChurch?.id ?? null;
    const assignedChurchCode = assignedChurch?.churchCode ?? null;
    const defaultRedirect =
      adminUser.role.name === 'CHURCH_ADMIN' && assignedChurchCode
        ? `/admin/${assignedChurchCode}`
        : '/admin';

    res.json({
      token,
      redirectTo: adminUser.mustChangePassword ? '/admin/change-password' : defaultRedirect,
      user: {
        id: adminUser.id,
        phone: adminUser.phone,
        fullName: adminUser.fullName,
        role: adminUser.role.name,
        memberId: adminUser.member?.id ?? null,
        churchId: assignedChurchId,
        churchCode: assignedChurchCode,
        mustChangePassword: adminUser.mustChangePassword,
      },
    });
  } catch (err) {
    console.error('admin/login error:', err);
    res.status(500).json({ error: 'Admin login failed.' });
  }
});

router.post('/admin/change-password', requireAuth, requireRole('SUPER_ADMIN', 'CHURCH_ADMIN'), async (req: Request, res: Response) => {
  try {
    const bcrypt = require('bcryptjs');
    const userId = req.user?.userId;
    const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };

    if (!currentPassword || !newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Current password and a new password (>= 8 characters) are required.' });
      return;
    }
    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'New password must be different from current password.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.passwordHash) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash, mustChangePassword: false },
    });

    res.json({ updated: true, mustChangePassword: false });
  } catch (err) {
    console.error('admin change-password error:', err);
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

// ─── Email OTP Auth (Nodemailer SMTP) ──────────────────────────────────────

if (process.env.NODE_ENV !== 'production') {
  router.get('/email/smtp-health', async (_req: Request, res: Response) => {
    const result = await verifySmtpConnection();
    res.status(result.ok ? 200 : 500).json({
      ok: result.ok,
      configured: Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL),
      ...(result.error ? { error: result.error } : {}),
    });
  });
}

const testOtpStore = new Map<string, string>();

function isQaOtpRetrievalAllowed(req: Request): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.NODE_ENV === 'test') return true;
  if (process.env.NODE_ENV === 'staging' && process.env.OTP_PROVIDER === 'test') {
    const secret = process.env.QA_OTP_SECRET;
    return Boolean(secret && req.headers['x-qa-otp-secret'] === secret);
  }
  return false;
}

// Test-only endpoint to retrieve latest OTP in test or protected QA staging
router.get('/test/latest-otp', (req: Request, res: Response) => {
  if (!isQaOtpRetrievalAllowed(req)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  const email = String(req.query.email || '').trim().toLowerCase();
  res.json({ email, otp: testOtpStore.get(email) || null });
});

router.post('/email/send-otp', otpLimiter, async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    const normalizedEmail = email?.trim().toLowerCase() || '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const member = await prisma.member.findFirst({
      where: { email: normalizedEmail, status: 'ACTIVE' },
    });

    // Check if this email has a pending church invitation instead of an active member account
    if (!member) {
      const pendingInvite = await prisma.churchInvitation.findFirst({
        where: {
          invitedEmail: normalizedEmail,
          status: { in: ['PENDING', 'SENT', 'SHARED'] },
          expiresAt: { gt: new Date() },
        },
      });
      if (pendingInvite) {
        res.status(403).json({
          error: 'You have a pending church invitation. Please open your invitation link or tap "Accept Church Invitation" to complete verification.',
          code: 'INVITATION_PENDING',
        });
        return;
      }
      res.json({ message: 'If this email is registered, a verification code has been sent.' });
      return;
    }

    // 60-second resend cooldown
    const recentOtp = await prisma.otpVerification.findFirst({
      where: { email: normalizedEmail },
      orderBy: { createdAt: 'desc' },
    });

    if (recentOtp && Date.now() - recentOtp.createdAt.getTime() < 60 * 1000) {
      res.status(429).json({ error: 'Please wait 60 seconds before requesting another OTP.' });
      return;
    }

    // Invalidate previous unverified OTPs for this email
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

    if (process.env.NODE_ENV === 'test') {
      testOtpStore.set(normalizedEmail, otp);
      const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
      if (smtpConfigured) {
        await sendOtpEmail(normalizedEmail, otp);
        res.json({ message: 'If this email is registered, a verification code has been sent.' });
      } else {
        res.json({ message: 'Test mode: SMTP not configured. Retrieve OTP via /api/auth/test/latest-otp.' });
      }
      return;
    }

    await sendOtpEmail(normalizedEmail, otp);
    res.json({ message: 'If this email is registered, a verification code has been sent.' });
  } catch (err) {
    console.error('email/send-otp error:', err);
    res.status(500).json({ error: 'Failed to send verification email. Please try again later.' });
  }
});

router.post('/email/verify-otp', async (req: Request, res: Response) => {
  try {
    const { email, otp, loginType } = req.body as {
      email?: string;
      otp?: string;
      loginType?: 'ADMIN' | 'MEMBER';
    };

    const normalizedEmail = email?.trim().toLowerCase() || '';
    const cleanOtp = otp?.trim() || '';

    if (!normalizedEmail || !/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ error: 'Valid email and 6-digit OTP are required.' });
      return;
    }

    const record = await prisma.otpVerification.findFirst({
      where: { email: normalizedEmail, verified: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
      return;
    }

    if (record.attempts >= 5) {
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please request a new OTP.' });
      return;
    }

    const isValid = verifyEmailOtpHash(normalizedEmail, cleanOtp, record.otpHash);
    if (!isValid) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ error: 'Invalid OTP code. Please try again.' });
      return;
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { verified: true },
    });

    const member = await prisma.member.findFirst({
      where: { email: normalizedEmail, status: 'ACTIVE' },
      include: { user: { include: { role: true, member: { include: { anniversary: true } } } } },
    });

    if (!member) {
      res.status(403).json({ error: 'This email is not registered as an active church member.' });
      return;
    }

    let user = member.user;
    if (!user) {
      user = await findOrCreateUser(member.phone, member.fullName);
      if (user.member && user.member.id !== member.id) {
        res.status(409).json({
          error: 'This phone number is already linked to another member account. Please contact your Church Admin.',
        });
        return;
      }
      await prisma.member.update({
        where: { id: member.id },
        data: { userId: user.id },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true, lastLoginAt: new Date() },
        include: { role: true, member: { include: { anniversary: true } } },
      });
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'Account deactivated. Contact church administration.' });
      return;
    }

    const isAdminRole = user.role.name === 'SUPER_ADMIN' || user.role.name === 'CHURCH_ADMIN';
    if (loginType === 'ADMIN' && !isAdminRole) {
      res.status(403).json({ error: 'Access denied. This account does not have Church Administrator privileges.' });
      return;
    }

    const token = signSessionToken({
      userId: user.id,
      phone: user.phone,
      role: user.role.name,
      fullName: user.fullName,
    });

    await logActivity({
      userId: user.id,
      action: 'LOGIN_EMAIL_OTP',
      entity: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({
      token,
      redirectTo: isAdminRole ? '/admin' : '/member',
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role.name,
        memberId: member.id,
      },
    });
  } catch (err) {
    console.error('email/verify-otp error:', err);
    res.status(500).json({ error: 'OTP verification failed.' });
  }
});

// ─── Registration Email OTP & Member Registration ───────────────────────────

router.post('/email/send-registration-otp', otpLimiter, async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    const normalizedEmail = email?.trim().toLowerCase() || '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const existingMember = await prisma.member.findFirst({
      where: { email: normalizedEmail },
    });

    if (existingMember) {
      res.status(409).json({ error: 'An account with this email is already registered. Please log in.' });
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

    if (process.env.NODE_ENV === 'test') {
      testOtpStore.set(normalizedEmail, otp);
      await sendOtpEmail(normalizedEmail, otp).catch(() => {});
    } else {
      await sendOtpEmail(normalizedEmail, otp);
    }

    res.json({ message: 'Verification code sent to your email address.' });
  } catch (err) {
    console.error('email/send-registration-otp error:', err);
    res.status(500).json({ error: 'Failed to send verification email. Please try again later.' });
  }
});

router.post('/register', async (req: Request, res: Response) => {
  try {
    const {
      email,
      otp,
      fullName,
      phone,
      gender,
      village,
      address,
      dateOfBirth,
      weddingAnniversary,
      showBirthdayPublic,
      birthdayGreetingConsent,
      showAnniversaryPublic,
      anniversaryGreetingConsent,
    } = req.body as {
      email?: string;
      otp?: string;
      fullName?: string;
      phone?: string;
      gender?: 'MALE' | 'FEMALE' | 'OTHER';
      village?: string;
      address?: string;
      dateOfBirth?: string;
      weddingAnniversary?: string;
      showBirthdayPublic?: boolean;
      birthdayGreetingConsent?: boolean;
      showAnniversaryPublic?: boolean;
      anniversaryGreetingConsent?: boolean;
    };

    const normalizedEmail = email?.trim().toLowerCase() || '';
    const cleanOtp = otp?.trim() || '';

    if (!normalizedEmail || !/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ error: 'Valid email and 6-digit OTP are required.' });
      return;
    }

    if (!fullName?.trim() || !phone?.trim() || !dateOfBirth) {
      res.status(400).json({ error: 'Full name, mobile number, and date of birth are required.' });
      return;
    }

    const parsedDob = new Date(dateOfBirth);
    if (Number.isNaN(parsedDob.getTime()) || parsedDob > new Date()) {
      res.status(400).json({ error: 'Please enter a valid date of birth (not in the future).' });
      return;
    }

    const existingMember = await prisma.member.findFirst({
      where: { email: normalizedEmail },
    });
    if (existingMember) {
      res.status(409).json({ error: 'An account with this email is already registered.' });
      return;
    }

    const record = await prisma.otpVerification.findFirst({
      where: { email: normalizedEmail, verified: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
      return;
    }

    if (record.attempts >= 5) {
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please request a new OTP.' });
      return;
    }

    const isValid = verifyEmailOtpHash(normalizedEmail, cleanOtp, record.otpHash);
    if (!isValid) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ error: 'Invalid OTP code. Please try again.' });
      return;
    }

    const normalizedPhone = normalizePhone(phone.trim());
    const user = await findOrCreateUser(normalizedPhone, fullName.trim());
    if (user.member) {
      res.status(409).json({ error: 'This mobile number is already linked to a registered member. Please log in or use a different mobile number.' });
      return;
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { verified: true },
    });
    const memberCode = `CSIM-${Date.now().toString().slice(-6)}`;

    const member = await prisma.member.create({
      data: {
        memberCode,
        userId: user.id,
        fullName: fullName.trim(),
        phone: normalizedPhone,
        email: normalizedEmail,
        gender: gender || null,
        dateOfBirth: parsedDob,
        weddingAnniversary: weddingAnniversary ? new Date(weddingAnniversary) : null,
        showBirthdayPublic: showBirthdayPublic !== undefined ? Boolean(showBirthdayPublic) : true,
        birthdayGreetingConsent: birthdayGreetingConsent !== undefined ? Boolean(birthdayGreetingConsent) : true,
        showAnniversaryPublic: Boolean(showAnniversaryPublic),
        anniversaryGreetingConsent: anniversaryGreetingConsent !== undefined ? Boolean(anniversaryGreetingConsent) : true,
        village: village?.trim() || null,
        address: address?.trim() || null,
        status: 'ACTIVE',
      },
    });

    const token = signSessionToken({
      userId: user.id,
      phone: user.phone,
      role: user.role.name,
      fullName: user.fullName,
    });

    await logActivity({
      userId: user.id,
      action: 'REGISTER_EMAIL_OTP',
      entity: 'Member',
      entityId: member.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      token,
      redirectTo: '/member',
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role.name,
        memberId: member.id,
      },
    });
  } catch (err) {
    console.error('register error:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// ─── Firebase Phone Auth: ID Token verification route ────────────────────────

router.post('/firebase-verify', async (req: Request, res: Response) => {
  try {
    const { idToken, fullName, loginType } = req.body as {
      idToken?: string;
      fullName?: string;
      loginType?: 'ADMIN' | 'MEMBER';
    };

    if (!idToken) {
      res.status(400).json({ error: 'Firebase ID token is required' });
      return;
    }

    // Verify Firebase ID token server-side — never trust frontend claims
    let firebaseUid: string;
    let firebasePhone: string | undefined;

    try {
      const decoded = await verifyFirebaseIdToken(idToken);
      firebaseUid = decoded.uid;
      firebasePhone = decoded.phone_number;
    } catch (firebaseErr) {
      console.error('Firebase token verification failed:', firebaseErr);
      res.status(401).json({ error: 'Firebase token verification failed. Please try again.' });
      return;
    }

    if (!firebasePhone) {
      res.status(400).json({ error: 'Firebase ID token does not contain a verified phone number.' });
      return;
    }

    const normalizedPhone = normalizePhone(firebasePhone);
    const user = await findOrCreateUser(normalizedPhone, fullName, firebaseUid);

    if (!user.isActive) {
      res.status(403).json({ error: 'Account deactivated. Contact church administration.' });
      return;
    }

    const isAdminRole = user.role.name === 'SUPER_ADMIN' || user.role.name === 'CHURCH_ADMIN';
    if (loginType === 'ADMIN' && !isAdminRole) {
      res.status(403).json({ error: 'Access denied. This number does not have Church Administrator privileges.' });
      return;
    }

    const token = signSessionToken({ userId: user.id, phone: user.phone, role: user.role.name, fullName: user.fullName });

    await logActivity({
      userId: user.id,
      action: 'LOGIN_FIREBASE_OTP',
      entity: 'User',
      entityId: user.id,
      details: `Firebase UID: ${firebaseUid}`,
      ipAddress: req.ip,
    });

    res.json({
      token,
      redirectTo: isAdminRole ? '/admin' : '/member',
      user: { id: user.id, phone: user.phone, fullName: user.fullName, role: user.role.name, memberId: user.member?.id ?? null },
    });
  } catch (err) {
    console.error('firebase-verify error:', err);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

// ─── Session & profile ────────────────────────────────────────────────────────

router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: { role: true, member: { include: { family: true, ministry: true, anniversary: true } } },
    });
    if (!user) { res.status(404).json({ error: 'User not found' }); return; }
    res.json({ id: user.id, phone: user.phone, fullName: user.fullName, role: user.role.name, member: user.member });
  } catch (err) {
    console.error('me error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

router.post('/logout', requireAuth, async (req: Request, res: Response) => {
  await logActivity({ userId: req.user?.userId, action: 'LOGOUT', entity: 'User', entityId: req.user?.userId, ipAddress: req.ip });
  res.json({ message: 'Logged out successfully' });
});

// ─── Phone SMS OTP Verification ───────────────────────────────────────────────

router.get('/test/latest-sms-otp', (req: Request, res: Response) => {
  if (!isQaOtpRetrievalAllowed(req)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  const phone = normalizePhoneNumber(String(req.query.phone || ''));
  res.json({ phone, otp: phone ? getTestSmsOtp(phone) : null });
});

router.post('/phone/send-otp', otpLimiter, async (req: Request, res: Response) => {
  try {
    const { phone } = req.body as { phone?: string };
    const normalizedPhone = normalizePhoneNumber(phone || '');

    if (!normalizedPhone) {
      res.status(400).json({ error: 'Please enter a valid mobile number (e.g., 10-digit or +E.164).' });
      return;
    }

    const recentOtp = await prisma.otpVerification.findFirst({
      where: { phone: normalizedPhone },
      orderBy: { createdAt: 'desc' },
    });

    if (recentOtp && Date.now() - recentOtp.createdAt.getTime() < 60 * 1000) {
      res.status(429).json({ error: 'Please wait 60 seconds before requesting another SMS OTP.' });
      return;
    }

    await prisma.otpVerification.updateMany({
      where: { phone: normalizedPhone, verified: false },
      data: { verified: true },
    });

    const otp = generateSmsOtpCode();
    const otpHash = hashEmailOtp(normalizedPhone, otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const record = await prisma.otpVerification.create({
      data: { phone: normalizedPhone, otpHash, expiresAt },
    });

    const smsResult = await sendSmsOtp(normalizedPhone, otp);
    if (!smsResult.delivered) {
      await prisma.otpVerification.delete({ where: { id: record.id } }).catch(() => {});
      res.status(502).json({ error: smsResult.error || 'Failed to deliver SMS verification code.' });
      return;
    }

    res.json({ message: 'Verification code sent to your mobile number.', phone: normalizedPhone });
  } catch (err) {
    console.error('phone/send-otp error:', err);
    res.status(500).json({ error: 'Failed to send SMS verification code.' });
  }
});

router.post('/phone/verify-otp', async (req: Request, res: Response) => {
  try {
    const { phone, otp } = req.body as { phone?: string; otp?: string };
    const normalizedPhone = normalizePhoneNumber(phone || '');
    const cleanOtp = otp?.trim() || '';

    if (!normalizedPhone || !/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ error: 'Valid phone number and 6-digit OTP are required.' });
      return;
    }

    const record = await prisma.otpVerification.findFirst({
      where: { phone: normalizedPhone, verified: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      res.status(400).json({ error: 'SMS OTP expired or not found. Please request a new OTP.' });
      return;
    }

    if (record.attempts >= 5) {
      res.status(429).json({ error: 'Maximum SMS OTP attempts exceeded. Please request a new OTP.' });
      return;
    }

    const isValid = verifyEmailOtpHash(normalizedPhone, cleanOtp, record.otpHash);
    if (!isValid) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ error: 'Invalid SMS OTP code. Please try again.' });
      return;
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { verified: true },
    });

    res.json({ verified: true, phone: normalizedPhone });
  } catch (err) {
    console.error('phone/verify-otp error:', err);
    res.status(500).json({ error: 'Failed to verify SMS OTP.' });
  }
});

export default router;
