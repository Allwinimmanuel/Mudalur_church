import { prisma } from './prisma';

interface NotifyChurchInput {
  churchId: number | null;
  category: string;
  title: string;
  message: string;
  dedupKey?: string;
  announcementId?: number;
}

/**
 * Delivers in-app notifications to all APPROVED & active members of a church,
 * respecting per-user NotificationPreference and preventing duplicates via dedupKey.
 */
export async function notifyApprovedChurchMembers(input: NotifyChurchInput): Promise<number> {
  const { churchId, category, title, message, dedupKey, announcementId } = input;
  if (!churchId) return 0;
  const rawMemberships = await prisma.memberChurch.findMany({
    where: { churchId, approvalStatus: 'APPROVED', isActive: true },
    select: { userId: true },
  });
  const activeMemberUsers = await prisma.member.findMany({
    where: { churchId, status: 'ACTIVE', userId: { in: rawMemberships.map((m) => m.userId) } },
    select: { userId: true },
  });
  const activeUserIds = activeMemberUsers.map((m) => m.userId).filter((id): id is number => id != null);
  const memberUsers = await prisma.user.findMany({
    where: { id: { in: activeUserIds }, role: { name: { notIn: ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] } } },
    select: { id: true },
  });
  const memberships = memberUsers.map((u) => ({ userId: u.id }));

  let createdCount = 0;
  for (const { userId } of memberships) {
    const pref = await prisma.notificationPreference.findUnique({
      where: { userId_churchId_category: { userId, churchId, category } },
    });
    if (pref && !pref.enabled) continue;

    try {
      await prisma.notification.create({
        data: {
          churchId,
          userId,
          title,
          message,
          category,
          dedupKey: dedupKey || null,
          announcementId: announcementId || null,
          status: 'SENT',
        },
      });
      createdCount++;
    } catch {
      // Unique constraint on (churchId, userId, dedupKey) prevents duplicate delivery
    }
  }
  return createdCount;
}

/**
 * Processes upcoming event reminders (7d, 3d, 1d, 0d) across all churches
 * using persistent dedupKey so multiple instances cannot send duplicates.
 */
export async function processUpcomingEventReminders(): Promise<number> {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 86400000);
  const events = await prisma.event.findMany({
    where: {
      startDate: { gte: now, lte: in7Days },
      status: { not: 'CANCELLED' },
    },
  });

  let sent = 0;
  for (const ev of events) {
    const daysLeft = Math.ceil((ev.startDate.getTime() - now.getTime()) / 86400000);
    let intervalTag = '';
    if (daysLeft <= 0) intervalTag = '0D';
    else if (daysLeft <= 1) intervalTag = '1D';
    else if (daysLeft <= 3) intervalTag = '3D';
    else if (daysLeft <= 7) intervalTag = '7D';
    if (!intervalTag) continue;

    sent += await notifyApprovedChurchMembers({
      churchId: ev.churchId,
      category: 'EVENT',
      title: `Event Reminder: ${ev.name}`,
      message: `${ev.name} is coming up on ${ev.startDate.toLocaleDateString()}${ev.venue ? ` at ${ev.venue}` : ''}.`,
      dedupKey: `EVENT_REMINDER:${ev.id}:${intervalTag}`,
    });
  }
  return sent;
}

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function matchesMonthDay(dt: Date | null | undefined, ref: Date): boolean {
  if (!dt) return false;
  const m = dt.getUTCMonth();
  const d = dt.getUTCDate();
  const rm = ref.getUTCMonth();
  const rd = ref.getUTCDate();
  if (m === 1 && d === 29 && !isLeapYear(ref.getUTCFullYear())) {
    return rm === 1 && rd === 28;
  }
  return m === rm && d === rd;
}

/**
 * Processes Birthday and Wedding Anniversary notifications for approved, active members
 * using persistent dedupKey so repeated or concurrent runs never duplicate.
 */
export async function processCelebrationReminders(
  baseDate: Date = new Date(),
  includeAdvance1d: boolean = true,
  churchFilterId?: number
): Promise<{ birthdays: number; anniversaries: number }> {
  const nextDay = new Date(baseDate.getTime() + 86400000);
  const where: any = { approvalStatus: 'APPROVED', isActive: true };
  if (churchFilterId) where.churchId = churchFilterId;

  const memberships = await prisma.memberChurch.findMany({
    where,
    select: { userId: true, churchId: true },
  });
  const userIds = Array.from(new Set(memberships.map((m) => m.userId)));
  const [users, profiles] = userIds.length
    ? await Promise.all([
        prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, fullName: true } }),
        prisma.member.findMany({
          where: { userId: { in: userIds } },
          select: { userId: true, dateOfBirth: true, weddingAnniversary: true, spouseName: true },
        }),
      ])
    : [[], []];
  const userMap = new Map(users.map((u) => [u.id, u]));
  const profMap = new Map(profiles.map((p) => [p.userId, p]));

  let birthdays = 0;
  let anniversaries = 0;
  const dayKey = baseDate.toISOString().slice(0, 10);
  const nextKey = nextDay.toISOString().slice(0, 10);

  for (const m of memberships) {
    const u = userMap.get(m.userId);
    if (!u) continue;
    const prof = profMap.get(m.userId);

    if (matchesMonthDay(prof?.dateOfBirth, baseDate)) {
      birthdays += await notifyApprovedChurchMembers({
        churchId: m.churchId,
        category: 'BIRTHDAY',
        title: `Happy Birthday, ${u.fullName}!`,
        message: `Wishing ${u.fullName} a blessed birthday today!`,
        dedupKey: `BIRTHDAY:${m.churchId}:${u.id}:${dayKey}`,
      });
    } else if (includeAdvance1d && matchesMonthDay(prof?.dateOfBirth, nextDay)) {
      birthdays += await notifyApprovedChurchMembers({
        churchId: m.churchId,
        category: 'BIRTHDAY',
        title: `Upcoming Birthday: ${u.fullName}`,
        message: `${u.fullName}'s birthday is tomorrow!`,
        dedupKey: `BIRTHDAY_1D:${m.churchId}:${u.id}:${nextKey}`,
      });
    }

    if (matchesMonthDay(prof?.weddingAnniversary, baseDate)) {
      const couple = prof?.spouseName ? `${u.fullName} & ${prof.spouseName}` : u.fullName;
      anniversaries += await notifyApprovedChurchMembers({
        churchId: m.churchId,
        category: 'ANNIVERSARY',
        title: `Happy Wedding Anniversary, ${couple}!`,
        message: `Wishing ${couple} a blessed wedding anniversary today!`,
        dedupKey: `ANNIVERSARY:${m.churchId}:${u.id}:${dayKey}`,
      });
    } else if (includeAdvance1d && matchesMonthDay(prof?.weddingAnniversary, nextDay)) {
      const couple = prof?.spouseName ? `${u.fullName} & ${prof.spouseName}` : u.fullName;
      anniversaries += await notifyApprovedChurchMembers({
        churchId: m.churchId,
        category: 'ANNIVERSARY',
        title: `Upcoming Anniversary: ${couple}`,
        message: `${couple}'s wedding anniversary is tomorrow!`,
        dedupKey: `ANNIVERSARY_1D:${m.churchId}:${u.id}:${nextKey}`,
      });
    }
  }

  return { birthdays, anniversaries };
}

/**
 * Notifies a single user in a church, respecting NotificationPreference and dedupKey.
 */
export async function notifyUserInChurch(input: {
  churchId: number | null;
  userId: number | null | undefined;
  category: string;
  title: string;
  message: string;
  dedupKey?: string;
}): Promise<number> {
  const { churchId, userId, category, title, message, dedupKey } = input;
  if (!churchId || !userId) return 0;
  const pref = await prisma.notificationPreference.findUnique({
    where: { userId_churchId_category: { userId, churchId, category } },
  });
  if (pref && !pref.enabled) return 0;
  try {
    await prisma.notification.create({
      data: { churchId, userId, category, title, message, dedupKey: dedupKey || null, status: 'SENT' },
    });
    return 1;
  } catch {
    return 0;
  }
}

/**
 * Notifies church admins/pastors in the active church.
 */
export async function notifyChurchAdminsAndPastors(input: {
  churchId: number | null;
  category: string;
  title: string;
  message: string;
  dedupKey?: string;
}): Promise<number> {
  const { churchId, category, title, message, dedupKey } = input;
  if (!churchId) return 0;
  const rawMemberships = await prisma.memberChurch.findMany({
    where: { churchId, approvalStatus: 'APPROVED', isActive: true },
    select: { userId: true },
  });
  const activeMemberUsers = await prisma.member.findMany({
    where: { churchId, status: 'ACTIVE', userId: { in: rawMemberships.map((m) => m.userId) } },
    select: { userId: true },
  });
  const activeUserIds = activeMemberUsers.map((m) => m.userId).filter((id): id is number => id != null);
  const memberUsers = await prisma.user.findMany({
    where: { id: { in: activeUserIds }, role: { name: { notIn: ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] } } },
    select: { id: true },
  });
  const memberships = memberUsers.map((u) => ({ userId: u.id }));
  const ids = memberships.map((m) => m.userId);
  if (ids.length === 0) return 0;
  const admins = await prisma.user.findMany({
    where: { id: { in: ids }, role: { name: { in: ['SUPER_ADMIN', 'CHURCH_ADMIN', 'PASTOR'] } } },
    select: { id: true },
  });
  let sent = 0;
  for (const a of admins) {
    sent += await notifyUserInChurch({ churchId, userId: a.id, category, title, message, dedupKey });
  }
  return sent;
}
