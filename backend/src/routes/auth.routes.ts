import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma';
import { requireAuth, signSessionToken } from '../middleware/auth';
import { logActivity } from '../utils/audit';
import { verifyFirebaseIdToken } from '../lib/firebaseAdmin';
import { generateEmailOtpCode, hashEmailOtp, sendOtpEmail, verifyEmailOtpHash, verifySmtpConnection } from '../utils/emailOtp';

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
    include: { role: true, member: true },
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
      include: { role: true, member: true },
    });
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, lastLoginAt: new Date() },
      include: { role: true, member: true },
    });
  }

  return user;
}

// ─── Static Admin Login ─────────────────────────────────────────────────────

router.post('/admin/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body as { username?: string; password?: string };
    const expectedUser = process.env.ADMIN_USERNAME || 'admin';
    const expectedPass = process.env.ADMIN_PASSWORD || 'Mudalur@2026';

    if (!username || !password || username.trim() !== expectedUser || password !== expectedPass) {
      res.status(401).json({ error: 'Invalid admin username or password.' });
      return;
    }

    const adminRole = await prisma.userRole.upsert({
      where: { name: 'SUPER_ADMIN' },
      update: {},
      create: { name: 'SUPER_ADMIN', description: 'Super Administrator' },
    });

    let adminUser = await prisma.user.findFirst({
      where: { roleId: adminRole.id },
      include: { role: true, member: true },
    });

    if (!adminUser) {
      adminUser = await prisma.user.create({
        data: {
          phone: '+910000000000',
          fullName: 'Church Administrator',
          roleId: adminRole.id,
          isVerified: true,
          isActive: true,
          lastLoginAt: new Date(),
        },
        include: { role: true, member: true },
      });
    } else {
      adminUser = await prisma.user.update({
        where: { id: adminUser.id },
        data: { lastLoginAt: new Date() },
        include: { role: true, member: true },
      });
    }

    const token = signSessionToken({
      userId: adminUser.id,
      phone: adminUser.phone,
      role: adminUser.role.name,
      fullName: adminUser.fullName,
    });

    await logActivity({
      userId: adminUser.id,
      action: 'LOGIN_ADMIN_STATIC',
      entity: 'User',
      entityId: adminUser.id,
      ipAddress: req.ip,
    });

    res.json({
      token,
      redirectTo: '/admin',
      user: {
        id: adminUser.id,
        phone: adminUser.phone,
        fullName: adminUser.fullName,
        role: adminUser.role.name,
        memberId: adminUser.member?.id ?? null,
      },
    });
  } catch (err) {
    console.error('admin/login error:', err);
    res.status(500).json({ error: 'Admin login failed.' });
  }
});

// ─── Email OTP Auth (Nodemailer SMTP) ──────────────────────────────────────

if (process.env.NODE_ENV !== 'production') {
  router.get('/email/smtp-health', async (_req: Request, res: Response) => {
    const result = await verifySmtpConnection();
    res.status(result.ok ? 200 : 500).json({
      ok: result.ok,
      configured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
      ...(result.error ? { error: result.error } : {}),
    });
  });
}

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

    // Generic response to prevent account enumeration
    if (!member) {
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
      include: { user: { include: { role: true, member: true } } },
    });

    if (!member) {
      res.status(403).json({ error: 'This email is not registered as an active church member.' });
      return;
    }

    let user = member.user;
    if (!user) {
      user = await findOrCreateUser(member.phone, member.fullName);
      await prisma.member.update({
        where: { id: member.id },
        data: { userId: user.id },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true, lastLoginAt: new Date() },
        include: { role: true, member: true },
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

    await sendOtpEmail(normalizedEmail, otp);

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
      include: { role: true, member: { include: { family: true, ministry: true } } },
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

export default router;
