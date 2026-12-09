import { prisma } from './prisma';

export interface PushSendResult {
  attempted: number;
  accepted: number;
  failed: number;
  ticketIds: string[];
}

export async function sendPushToUser(
  userId: number,
  title: string,
  body: string,
  data: Record<string, unknown> = {}
): Promise<PushSendResult> {
  const tokens = await prisma.deviceToken.findMany({
    where: { userId, isActive: true },
    select: { id: true, token: true },
  });

  if (tokens.length === 0) {
    return { attempted: 0, accepted: 0, failed: 0, ticketIds: [] };
  }

  const expoMessages = tokens
    .filter((t) => t.token.startsWith('ExponentPushToken[') || t.token.startsWith('ExpoPushToken['))
    .map((t) => ({
      id: t.id,
      payload: {
        to: t.token,
        sound: 'default',
        title,
        body,
        data,
      },
    }));

  if (expoMessages.length === 0) {
    return { attempted: 0, accepted: 0, failed: 0, ticketIds: [] };
  }

  let accepted = 0;
  let failed = 0;
  const ticketIds: string[] = [];

  try {
    const resp = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(expoMessages.map((m) => m.payload)),
    });

    if (!resp.ok) {
      return { attempted: expoMessages.length, accepted: 0, failed: expoMessages.length, ticketIds: [] };
    }

    const json = (await resp.json().catch(() => ({}))) as {
      data?: Array<{ id?: string; status?: string; details?: { error?: string } }>;
    };
    const tickets = Array.isArray(json.data) ? json.data : [];

    for (let i = 0; i < expoMessages.length; i++) {
      const ticket = tickets[i];
      if (ticket?.status === 'ok') {
        accepted += 1;
        if (ticket.id) {
          ticketIds.push(ticket.id);
          const churchId = typeof data.churchId === 'number' ? data.churchId : undefined;
          const memberId = typeof data.memberId === 'number' ? data.memberId : undefined;
          const occasionType = typeof data.occasionType === 'string' ? data.occasionType : undefined;
          const occasionYear = typeof data.occasionYear === 'number' ? data.occasionYear : undefined;
          if (churchId && memberId && occasionType && occasionYear) {
            await prisma.pushDeliveryReceipt.create({
              data: {
                churchId,
                userId,
                memberId,
                occasionType,
                occasionYear,
                ticketId: ticket.id,
                deviceTokenId: expoMessages[i].id,
                pushStatus: 'ACCEPTED',
                receiptStatus: 'PENDING',
              },
            }).catch(() => {});
          }
        }
      } else {
        failed += 1;
        if (ticket?.details?.error === 'DeviceNotRegistered') {
          await prisma.deviceToken.update({
            where: { id: expoMessages[i].id },
            data: { isActive: false },
          }).catch(() => {});
        }
      }
    }
  } catch {
    failed = expoMessages.length;
  }

  return { attempted: expoMessages.length, accepted, failed, ticketIds };
}

export async function fetchExpoPushReceipts(
  ticketIds: string[]
): Promise<Record<string, { status: string; error?: string }>> {
  if (ticketIds.length === 0) return {};
  try {
    const resp = await fetch('https://exp.host/--/api/v2/push/getReceipts', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ticketIds }),
    });
    if (!resp.ok) return {};
    const json = (await resp.json().catch(() => ({}))) as {
      data?: Record<string, { status?: string; details?: { error?: string } }>;
    };
    const out: Record<string, { status: string; error?: string }> = {};
    for (const [id, rec] of Object.entries(json.data || {})) {
      out[id] = { status: rec.status || 'unknown', error: rec.details?.error };
    }
    return out;
  } catch {
    return {};
  }
}

export async function pollPendingPushReceipts(): Promise<void> {
  const pending = await prisma.pushDeliveryReceipt.findMany({
    where: { receiptStatus: 'PENDING' },
    take: 100,
    orderBy: { createdAt: 'asc' },
  });
  if (pending.length === 0) return;

  const receipts = await fetchExpoPushReceipts(pending.map((p) => p.ticketId));
  const now = new Date();
  for (const item of pending) {
    const rec = receipts[item.ticketId];
    if (!rec) {
      await prisma.pushDeliveryReceipt.update({
        where: { id: item.id },
        data: { lastCheckedAt: now },
      }).catch(() => {});
      continue;
    }
    const nextStatus = rec.status === 'ok' ? 'CONFIRMED' : 'FAILED';
    await prisma.pushDeliveryReceipt.update({
      where: { id: item.id },
      data: {
        receiptStatus: nextStatus,
        providerErrorCode: rec.error || null,
        lastCheckedAt: now,
      },
    }).catch(() => {});
    if (rec.error === 'DeviceNotRegistered') {
      await prisma.deviceToken.update({
        where: { id: item.deviceTokenId },
        data: { isActive: false },
      }).catch(() => {});
    }
  }
}
