import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { RoleType } from '@prisma/client';

export interface AuthUser {
  userId: number;
  phone: string;
  role: RoleType;
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const DEVELOPMENT_JWT_SECRET = 'mudalur-church-dev-jwt-secret-key-2026';

export function resolveJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const configuredSecret = env.JWT_SECRET?.trim();
  if (
    env.NODE_ENV === 'production' &&
    (!configuredSecret || configuredSecret === DEVELOPMENT_JWT_SECRET)
  ) {
    throw new Error('JWT_SECRET must be configured with a non-default value in production.');
  }
  return configuredSecret || DEVELOPMENT_JWT_SECRET;
}

const JWT_SECRET = resolveJwtSecret();

export function signSessionToken(payload: AuthUser): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function requireRole(...allowedRoles: RoleType[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this resource' });
      return;
    }
    next();
  };
}
