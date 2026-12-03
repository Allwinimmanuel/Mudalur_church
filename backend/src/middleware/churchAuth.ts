import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';

/**
 * Verifies that the authenticated user has an APPROVED, active membership
 * in the requested churchId (or holds an admin/pastor role).
 * Prevents members from accessing another church by spoofing churchId.
 */
export async function requireApprovedMembership(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const rawChurchId =
      req.query.churchId ?? req.params.churchId ?? req.body?.churchId;
    const churchId = Number(rawChurchId);

    if (!churchId || Number.isNaN(churchId)) {
      res.status(400).json({ message: 'Valid churchId is required.' });
      return;
    }

    const church = await prisma.church.findUnique({ where: { id: churchId } });
    if (!church || !church.isActive) {
      res.status(404).json({ message: 'Church not found or inactive.' });
      return;
    }

    const role = req.user.role || '';
    if (role === 'SUPER_ADMIN') {
      next();
      return;
    }

    // Both ordinary members and CHURCH_ADMIN / PASTOR must have an APPROVED
    // active membership in the requested churchId (prevents cross-church admin access).
    const membership = await prisma.memberChurch.findUnique({
      where: { userId_churchId: { userId: req.user.userId, churchId } },
    });

    if (!membership || !membership.isActive || membership.approvalStatus !== 'APPROVED') {
      res.status(403).json({
        message: 'Access denied. Approved membership for this church is required.',
      });
      return;
    }

    next();
  } catch {
    res.status(500).json({ message: 'Failed to verify church membership.' });
  }
}
