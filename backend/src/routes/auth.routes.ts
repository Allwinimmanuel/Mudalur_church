import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma';
import { generateOtpCode, hashOtp, sendSmsOtp, verifyOtpHash } from '../utils/otp';
import { requireAuth, signSessionToken } from '../middleware/auth';
import { logActivity } from '../utils/audit';
import { verifyFirebaseIdToken } from '../lib/firebaseAdmin';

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

// ─── Existing OTP routes (backend HMAC mock / SMS gateway) ───────────────────

router.post('/send-otp', otpLimiter, async (req: Request, res: Response) => {
  try {
    const { phone } = req.body as { phone?: string };
    if (!phone || phone.trim().length < 10) {
      res.status(400).json({ error: 'Valid phone number is required' });
      return;
    }

    const normalizedPhone = normalizePhone(phone.trim());
    const otp = generateOtpCode();
    const otpHash = hashOtp(normalizedPhone, otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.otpVerification.create({
      data: { phone: normalizedPhone, otpHash, expiresAt },
    });

    const delivery = await sendSmsOtp(normalizedPhone, otp);

    res.json({
      message: 'OTP sent successfully',
      phone: normalizedPhone,
      provider: delivery.provider,
      ...(process.env.NODE_ENV === 'development' && delivery.provider === 'mock' ? { devOtp: otp } : {}),
    });
  } catch (err) {
    console.error('send-otp error:', err);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

router.post('/verify-otp', async (req: Request, res: Response) => {
  try {
    const { phone, otp, fullName, loginType } = req.body as {
      phone?: string;
      otp?: string;
      fullName?: string;
      loginType?: 'ADMIN' | 'MEMBER';
    };
    if (!phone || !otp) {
      res.status(400).json({ error: 'Phone number and OTP are required' });
      return;
    }

    const normalizedPhone = normalizePhone(phone.trim());
    const record = await prisma.otpVerification.findFirst({
      where: { phone: normalizedPhone, verified: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      res.status(400).json({ error: 'OTP expired or not found. Please request a new OTP.' });
      return;
    }

    if (record.attempts >= 5) {
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Request a new OTP.' });
      return;
    }

    const isValid = verifyOtpHash(normalizedPhone, otp.trim(), record.otpHash);
    if (!isValid) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ error: 'Invalid OTP code' });
      return;
    }

    await prisma.otpVerification.update({ where: { id: record.id }, data: { verified: true } });

    const user = await findOrCreateUser(normalizedPhone, fullName);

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

    await logActivity({ userId: user.id, action: 'LOGIN_OTP', entity: 'User', entityId: user.id, ipAddress: req.ip });

    res.json({
      token,
      redirectTo: isAdminRole ? '/admin' : '/member',
      user: { id: user.id, phone: user.phone, fullName: user.fullName, role: user.role.name, memberId: user.member?.id ?? null },
    });
  } catch (err) {
    console.error('verify-otp error:', err);
    res.status(500).json({ error: 'OTP verification failed' });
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
