import { prisma } from './prisma';

export interface PushSendResult {
  attempted: number;
  accepted: number;
  failed: number;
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
    return { attempted: 0, accepted: 0, failed: 0 };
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
    return { attempted: 0, accepted: 0, failed: 0 };
  }

  let accepted = 0;
  let failed = 0;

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
      return { attempted: expoMessages.length, accepted: 0, failed: expoMessages.length };
    }

    const json = (await resp.json().catch(() => ({}))) as {
      data?: Array<{ status?: string; details?: { error?: string } }>;
    };
    const tickets = Array.isArray(json.data) ? json.data : [];

    for (let i = 0; i < expoMessages.length; i++) {
      const ticket = tickets[i];
      if (ticket?.status === 'ok') {
        accepted += 1;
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

  return { attempted: expoMessages.length, accepted, failed };
}
