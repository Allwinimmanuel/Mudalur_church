
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dns from 'node:dns/promises';
import net from 'node:net';

import authRoutes from './routes/auth.routes';
import mediaRoutes from './routes/media.routes';
import membersRoutes from './routes/members.routes';
import songsRoutes from './routes/songs.routes';
import eventsRoutes from './routes/events.routes';
import communityRoutes from './routes/community.routes';
import adminRoutes from './routes/admin.routes';
import pastoralRoutes from './routes/pastoral.routes';

const app = express();
const PORT = process.env.PORT || 5000;
app.set('trust proxy', 1);

app.use(helmet());

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));

// Rate limiter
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

// Temporary database network diagnostic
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

    let dnsResult;

    try {
      dnsResult = await dns.lookup(host);
    } catch (error) {
      res.json({
        dns: 'FAILED',
        tcp: 'NOT_TESTED',
        error:
          error instanceof Error
            ? error.message
            : 'DNS lookup failed',
      });
      return;
    }

    const tcpResult = await new Promise<string>((resolve) => {
      const socket = net.createConnection({
        host,
        port,
      });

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

    res.json({
      dns: 'SUCCESS',
      resolvedAddress: dnsResult.address,
      tcp: tcpResult,
      port,
    });
  } catch {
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
app.use('/api/pastoral', pastoralRoutes);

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

// Start server
app.listen(PORT, () => {
  console.log(
    `CSI Mudalur Church API running on port ${PORT}`
  );
});
