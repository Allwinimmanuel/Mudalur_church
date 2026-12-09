
import dotenv from 'dotenv';
import path from 'node:path';
dotenv.config({ path: path.resolve(process.cwd(), process.env.NODE_ENV === 'test' ? '.env.test' : '.env') });
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs';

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
import { enforceTenantScope } from './middleware/churchAuth';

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

app.use(express.json({ limit: '5mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CSI Mudalur Church API',
  });
});

// Temporary database diagnostic
app.get('/api/diagnostics/db-network', async (_req, res) => {
  try {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      res.status(500).json({
        error: 'DATABASE_URL is missing',
      });
      return;
    }

    const dbUrl = new URL(databaseUrl);
    const host = dbUrl.hostname;
    const port = Number(dbUrl.port || 3306);

    // Check SSL certificate path
    const certificateSetting = dbUrl.searchParams.get('sslcert');

    const certificatePath = certificateSetting
      ? path.resolve(
        process.cwd(),
        decodeURIComponent(certificateSetting)
      )
      : null;

    const certificateExists = certificatePath
      ? fs.existsSync(certificatePath)
      : false;

    const certificateSize =
      certificateExists && certificatePath
        ? fs.statSync(certificatePath).size
        : 0;

    // Check DNS
    let dnsResult;

    try {
      dnsResult = await dns.lookup(host);
    } catch (error) {
      res.status(503).json({
        stage: 'DNS',
        status: 'FAILED',
        error:
          error instanceof Error
            ? error.message
            : 'DNS lookup failed',
      });
      return;
    }

    // Check TCP connectivity
    const tcpResult = await new Promise<string>((resolve) => {
      const socket = net.createConnection({ host, port });

      socket.setTimeout(7000);

      socket.once('connect', () => {
        socket.destroy();
        resolve('CONNECTED');
      });

      socket.once('timeout', () => {
        socket.destroy();
        resolve('TIMEOUT');
      });

      socket.once('error', (error: NodeJS.ErrnoException) => {
        resolve(`FAILED: ${error.code || 'UNKNOWN'}`);
      });
    });

    // Test actual Prisma database connection
    try {
      await prisma.$queryRaw`SELECT 1`;

      res.json({
        dns: 'SUCCESS',
        resolvedAddress: dnsResult.address,
        tcp: tcpResult,
        port,
        sslCertificate: {
          configured: Boolean(certificateSetting),
          exists: certificateExists,
          sizeBytes: certificateSize,
        },
        prisma: 'CONNECTED',
        database: 'SUCCESS',
      });
    } catch (error) {
      const prismaError = error as {
        name?: string;
        code?: string;
        message?: string;
      };

      console.error('Database diagnostic failed:', error);

      res.status(503).json({
        dns: 'SUCCESS',
        tcp: tcpResult,
        sslCertificate: {
          configured: Boolean(certificateSetting),
          exists: certificateExists,
          sizeBytes: certificateSize,
        },
        prisma: 'FAILED',
        errorName: prismaError.name || 'UnknownError',
        errorCode: prismaError.code || 'UNKNOWN',
        errorMessage: prismaError.message || 'Database query failed',
      });
    }
  } catch (error) {
    console.error('Diagnostic configuration failed:', error);

    res.status(500).json({
      error: 'Diagnostic configuration failed',
    });
  }
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api', mediaRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/songs', songsRoutes);
app.use('/api', eventsRoutes);
app.use('/api', communityRoutes);
app.use('/api', adminRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/admin', reportsSettingsRoutes);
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

export function shouldStartGreetingScheduler(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== 'test' && env.ENABLE_AUTOMATIC_GREETINGS === 'true';
}

app.listen(PORT, () => {
  console.log(`CSI Mudalur Church API running on port ${PORT}`);
  if (shouldStartGreetingScheduler()) {
    startGreetingScheduler();
  }
  if (process.env.NODE_ENV !== 'test') {
    const envSuperAdminPw = process.env.SUPER_ADMIN_PASSWORD?.trim();
    if (envSuperAdminPw) {
      bcrypt
        .hash(envSuperAdminPw, 10)
        .then(async (passwordHash) => {
          const updated = await prisma.user.updateMany({
            where: { role: { name: 'SUPER_ADMIN' } },
            data: { passwordHash, isActive: true, isVerified: true },
          });
          if (updated.count === 0) {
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
