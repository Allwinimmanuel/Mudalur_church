import { prisma } from '../lib/prisma';

export async function logActivity(params: {
  userId?: number;
  action: string;
  entity: string;
  entityId?: string | number;
  details?: string;
  ipAddress?: string;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId !== undefined ? String(params.entityId) : undefined,
        details: params.details,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    console.error('Failed to write activity log:', err);
  }
}
