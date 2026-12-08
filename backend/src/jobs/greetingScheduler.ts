import { prisma } from '../lib/prisma';
import { sendCelebrationEmail } from '../utils/emailOtp';
import { sendPushToUser } from '../lib/pushService';

function getIstDateParts(now = new Date()) {
  const istStr = now.toLocaleString('en-CA', { timeZone: 'Asia/Kolkata', hour12: false });
  // Format: YYYY-MM-DD, HH:MM:SS
  const [datePart, timePart] = istStr.split(',').map((s) => s.trim());
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  return { year, month, day, hour, minute };
}

async function claimAndSendGreeting(
  memberId: number,
  userId: number | null,
  churchId: number | null,
  email: string,
  fullName: string,
  occasionType: string,
  occasionYear: number,
  subject: string,
  message: string
) {
  try {
    await prisma.greetingLog.create({
      data: {
        memberId,
        occasionType,
        occasionYear,
        status: 'SENDING',
        message,
      },
    });
  } catch {
    // Already claimed or sent for this year/occasion
    return;
  }

  if (userId && churchId) {
    try {
      await prisma.notification.create({
        data: {
          churchId,
          userId,
          title: subject,
          message,
          category: occasionType,
          dedupKey: `${occasionType}:${occasionYear}:${memberId}`,
          channel: 'IN_APP',
          status: 'SENT',
        },
      });
    } catch {
      // Ignore duplicate dedupKey
    }
    await sendPushToUser(userId, subject, message, {
      occasionType,
      occasionYear,
      churchId,
      memberId,
    }).catch(() => {});
  }

  try {
    await sendCelebrationEmail(email, subject, message);
    await prisma.greetingLog.update({
      where: {
        memberId_occasionType_occasionYear: {
          memberId,
          occasionType,
          occasionYear,
        },
      },
      data: { status: 'SENT', sentAt: new Date() },
    });
  } catch (err) {
    await prisma.greetingLog.update({
      where: {
        memberId_occasionType_occasionYear: {
          memberId,
          occasionType,
          occasionYear,
        },
      },
      data: {
        status: 'FAILED',
        errorMessage: err instanceof Error ? err.message.slice(0, 250) : 'Send failed',
      },
    });
  }
}

export async function runDailyGreetingsCheck() {
  const { year, month, day } = getIstDateParts();

  // 1. Personal Birthdays & Wedding Anniversaries
  const members = await prisma.member.findMany({
    where: {
      status: 'ACTIVE',
      email: { not: null },
    },
    select: {
      id: true,
      userId: true,
      churchId: true,
      fullName: true,
      email: true,
      dateOfBirth: true,
      weddingAnniversary: true,
      birthdayGreetingConsent: true,
      anniversaryGreetingConsent: true,
    },
  });

  for (const m of members) {
    if (!m.email) continue;

    if (m.birthdayGreetingConsent && m.dateOfBirth) {
      const dob = new Date(m.dateOfBirth);
      if (dob.getUTCMonth() + 1 === month && dob.getUTCDate() === day) {
        await claimAndSendGreeting(
          m.id,
          m.userId,
          m.churchId,
          m.email,
          m.fullName,
          'BIRTHDAY',
          year,
          'Happy Birthday!',
          `Dear ${m.fullName}, C.S.I. St. Michael & All Angels Church, Mudalur wishes you a blessed and joyful Birthday! May God's grace guide you throughout the year.`
        );
      }
    }

    if (m.anniversaryGreetingConsent && m.weddingAnniversary) {
      const ann = new Date(m.weddingAnniversary);
      if (ann.getUTCMonth() + 1 === month && ann.getUTCDate() === day) {
        await claimAndSendGreeting(
          m.id,
          m.userId,
          m.churchId,
          m.email,
          m.fullName,
          'ANNIVERSARY',
          year,
          'Happy Wedding Anniversary!',
          `Dear ${m.fullName}, C.S.I. St. Michael & All Angels Church, Mudalur wishes you a blessed Wedding Anniversary! May the Lord continue to bless your family.`
        );
      }
    }
  }

  // 2. Fixed-date Church Festival Wishes (e.g., Dec 25 Christmas, Jan 1 New Year)
  const festivals: Array<{ month: number; day: number; type: string; subject: string; message: string }> = [
    {
      month: 12,
      day: 25,
      type: 'CHRISTMAS',
      subject: 'Merry Christmas!',
      message: 'Wishing you and your family a joyful and blessed Christmas from C.S.I. St. Michael & All Angels Church, Mudalur!',
    },
    {
      month: 1,
      day: 1,
      type: 'NEW_YEAR',
      subject: 'Happy New Year!',
      message: 'Wishing you a blessed and prosperous New Year from C.S.I. St. Michael & All Angels Church, Mudalur!',
    },
  ];

  for (const fest of festivals) {
    if (fest.month === month && fest.day === day) {
      for (const m of members) {
        if (!m.email || !m.birthdayGreetingConsent) continue;
        await claimAndSendGreeting(m.id, m.userId, m.churchId, m.email, m.fullName, fest.type, year, fest.subject, fest.message);
      }
    }
  }
}

export function startGreetingScheduler() {
  let lastRunDateKey = '';

  const tick = async () => {
    const { year, month, day, hour, minute } = getIstDateParts();
    const dateKey = `${year}-${month}-${day}`;
    // Run at 12:00 AM IST (00:00 - 00:05) once per day
    if (hour === 0 && minute <= 5 && lastRunDateKey !== dateKey) {
      lastRunDateKey = dateKey;
      try {
        await runDailyGreetingsCheck();
      } catch (err) {
        console.error('Greeting scheduler error:', err);
      }
    }
  };

  setInterval(() => {
    void tick();
  }, 60_000);
}
