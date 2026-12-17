
import dotenv from 'dotenv';
import path from 'node:path';
dotenv.config({ path: path.resolve(process.cwd(), process.env.NODE_ENV === 'test' ? '.env.test' : '.env') });
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { prisma } from './lib/prisma';

import authRoutes from './routes/auth.routes';
import mediaRoutes from './routes/media.routes';
import membersRoutes from './routes/members.routes';
import songsRoutes from './routes/songs.routes';
import eventsRoutes from './routes/events.routes';
import communityRoutes from './routes/community.routes';
import adminRoutes from './routes/admin.routes';
import financeRoutes from './routes/finance.routes';
import reportsSettingsRoutes from './routes/reports-settings.routes';
import pastoralRoutes from './routes/pastoral.routes';
import greetingsRoutes from './routes/greetings.routes';
import churchesRoutes from './routes/churches.routes';
import tenantRoutes from './routes/tenant.routes';
import volunteersRoutes from './routes/volunteers.routes';
import sacramentalRoutes from './routes/sacramental.routes';
import documentsRoutes from './routes/documents.routes';
import notificationsRoutes from './routes/notifications.routes';
import analyticsRoutes from './routes/analytics.routes';
import invitationsRoutes from './routes/invitations.routes';
import dailyVerseRoutes from './routes/dailyVerse.routes';
import { startDailyVerseScheduler } from './jobs/dailyVerseScheduler';
import { enforceTenantScope } from './middleware/churchAuth';
import { LOGO_UPLOAD_ROOT, LOGO_UPLOAD_JSON_LIMIT_BYTES } from './lib/logoStorage';

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1);

app.use(helmet());

const ALLOWED_ORIGINS = Array.from(
  new Set(
    [
      ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',').map((u) => u.trim()) : []),
      'https://mudalur-church.vercel.app',
      'http://localhost:3000',
      'http://localhost:8081',
      'http://localhost:8084',
      'http://localhost:8083',
    ].filter((o): o is string => Boolean(o))
  )
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow native mobile/curl requests (no Origin header), explicitly allowlisted origins,
      // or valid dynamic *.localhost:3000 dev church subdomains in non-production.
      const isDevSubdomainOrigin =
        process.env.NODE_ENV !== 'production' &&
        Boolean(origin && (/^http:\/\/[a-z0-9-]+\.localhost:3000$/i.test(origin) || origin === 'http://192.168.1.2:3000'));
      if (!origin || ALLOWED_ORIGINS.includes(origin) || isDevSubdomainOrigin) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// JSON body parsing. The church logo upload route gets a slightly larger limit
// (a 5 MB image is ~6.7 MB as base64 JSON); every other route keeps the 5 MB limit.
// The 5 MB decoded-image limit itself is enforced in lib/logoStorage.
const LOGO_UPLOAD_ROUTE = '/api/churches/logo';
const defaultJsonParser = express.json({ limit: '5mb' });
const logoJsonParser = express.json({ limit: LOGO_UPLOAD_JSON_LIMIT_BYTES });
app.use((req, res, next) => {
  const normalizedPath = req.path.replace(/\/+$/, '').toLowerCase();
  if (req.method === 'POST' && normalizedPath === LOGO_UPLOAD_ROUTE) {
    logoJsonParser(req, res, (err?: unknown) => {
      if ((err as { type?: string } | undefined)?.type === 'entity.too.large') {
        res.status(413).json({ error: 'Logo image must be 5 MB or smaller.' });
        return;
      }
      next(err);
    });
    return;
  }
  defaultJsonParser(req, res, next);
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});

// Public church logo files. Helmet's default Cross-Origin-Resource-Policy (same-origin)
// blocks the Admin web app (a different origin) from rendering them, so it is relaxed
// to cross-origin for this static route ONLY. Helmet's nosniff and CSP headers still apply.
app.use(
  '/uploads/church-logos',
  express.static(LOGO_UPLOAD_ROOT, {
    dotfiles: 'deny',
    index: false,
    redirect: false,
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  })
);
app.use(
  '/uploads/announcements',
  express.static(path.resolve(__dirname, '../uploads/announcements'), {
    dotfiles: 'deny',
    index: false,
    redirect: false,
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  })
);
app.use('/api', apiLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CSI Mudalur Church API',
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api', mediaRoutes);
app.use('/api', dailyVerseRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/songs', songsRoutes);
app.use('/api', eventsRoutes);
app.use('/api', communityRoutes);
app.use('/api', adminRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/admin', reportsSettingsRoutes);
app.use('/api', reportsSettingsRoutes);
app.use('/api/pastoral', pastoralRoutes);
app.use('/api/greetings', greetingsRoutes);
app.use('/api', churchesRoutes);
app.use('/api', tenantRoutes);
app.use('/api/volunteers', volunteersRoutes);
app.use('/api/sacramental', sacramentalRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/invitations', invitationsRoutes);

// Error handler
app.use(
  (
    err: Error & { status?: number; type?: string },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (
      err instanceof SyntaxError &&
      err.status === 400 &&
      'body' in err
    ) {
      res.status(400).json({
        error: 'Invalid JSON request body',
      });
      return;
    }

    console.error('Unhandled error:', err);

    res.status(500).json({
      error: 'Internal server error',
    });
  }
);

import { startGreetingScheduler } from './jobs/greetingScheduler';
import bcrypt from 'bcryptjs';

app.listen(PORT, () => {
  void (async () => {
    try {
      await prisma.$executeRawUnsafe('ALTER TABLE `members` MODIFY COLUMN `profile_photo` LONGTEXT NULL');
      await prisma.$executeRawUnsafe('ALTER TABLE `anniversaries` MODIFY COLUMN `couple_photo` LONGTEXT NULL');
      await prisma.$executeRawUnsafe('ALTER TABLE `activity_logs` MODIFY COLUMN `details` LONGTEXT NULL');
    } catch {
      // ignore if already LONGTEXT or non-MySQL
    }
  })();
  console.log(`CSI Mudalur Church API running on port ${PORT}`);
  if (process.env.NODE_ENV !== 'test') {
    startDailyVerseScheduler();
  }
  if (process.env.NODE_ENV !== 'test') {
    // SUPER_ADMIN_PASSWORD only bootstraps the first Super Admin when none exists.
    // Existing Super Admin passwords are never overwritten on startup unless
    // SUPER_ADMIN_PASSWORD_RESET=true is set explicitly (remove it again after one deploy).
    const envSuperAdminPw = process.env.SUPER_ADMIN_PASSWORD?.trim();
    const forceReset = process.env.SUPER_ADMIN_PASSWORD_RESET === 'true';
    if (envSuperAdminPw) {
      bcrypt
        .hash(envSuperAdminPw, 10)
        .then(async (passwordHash) => {
          const existingCount = await prisma.user.count({
            where: { role: { name: 'SUPER_ADMIN' } },
          });
          if (existingCount > 0) {
            if (!forceReset) return;
            const updated = await prisma.user.updateMany({
              where: { role: { name: 'SUPER_ADMIN' } },
              data: { passwordHash, isActive: true, isVerified: true },
            });
            console.warn(
              `SUPER_ADMIN_PASSWORD_RESET=true: reset password for ${updated.count} Super Admin account(s). Remove this variable now.`
            );
            return;
          }
          {
            const superRole = await prisma.userRole.upsert({
              where: { name: 'SUPER_ADMIN' },
              update: {},
              create: { name: 'SUPER_ADMIN' },
            });
            await prisma.user.create({
              data: {
                phone: 'superadmin',
                fullName: 'superadmin',
                passwordHash,
                roleId: superRole.id,
                isActive: true,
                isVerified: true,
              },
            });
          }
        })
        .catch((err) => console.error('Failed to sync SUPER_ADMIN_PASSWORD:', err));
    }
  }
});
