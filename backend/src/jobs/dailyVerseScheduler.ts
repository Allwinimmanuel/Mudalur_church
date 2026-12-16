import fs from 'fs';
import path from 'path';
import { prisma } from '../lib/prisma';
import { sendPushToUser } from '../lib/pushService';

export const TAMIL_BOOK_NAMES = [
  'ஆதியாகமம்', 'யாத்திராகமம்', 'லேவியராகமம்', 'எண்ணாகமம்', 'உபாகமம்',
  'யோசுவா', 'நியாயாதிபதிகள்', 'ரூத்', '1 சாமுவேல்', '2 சாமுவேல்',
  '1 இராஜாக்கள்', '2 இராஜாக்கள்', '1 நாளாகமம்', '2 நாளாகமம்', 'எஸ்றா',
  'நெகேமியா', 'எஸ்தர்', 'யோபு', 'சங்கீதம்', 'நீதிமொழிகள்',
  'பிரசங்கி', 'உன்னதப்பாட்டு', 'ஏசாயா', 'எரேமியா', 'புலம்பல்',
  'எசேக்கியேல்', 'தானியேல்', 'ஓசியா', 'யோவேல்', 'ஆமோஸ்',
  'ஒபதியா', 'யோனா', 'மீகா', 'நாகூம்', 'ஆபகூக்',
  'செப்பனியா', 'ஆகாய்', 'சகரியா', 'மல்கியா',
  'மத்தேயு', 'மாற்கு', 'லுக்கா', 'யோவான்', 'அப்போஸ்தலர்',
  'ரோமர்', '1 கொரிந்தியர்', '2 கொரிந்தியர்', 'கலாத்தியர்', 'எபேசியர்',
  'பிலிப்பியர்', 'கொலோசெயர்', '1 தெசலோனிக்கேயர்', '2 தெசலோனிக்கேயர்',
  '1 தீமோத்தேயு', '2 தீமோத்தேயு', 'தீத்து', 'பிலேமோன்', 'எபிரெயர்',
  'யாக்கோபு', '1 பேதுரு', '2 பேதுரு', '1 யோவான்', '2 யோவான்', '3 யோவான்',
  'யூதா', 'வெளிப்படுத்தல்',
];

interface RawBook {
  Chapter?: Array<{ Verse?: Array<{ Verse?: string }> }>;
}

let cachedBooks: RawBook[] | null = null;

export function loadTamilBibleBooks(): RawBook[] {
  if (cachedBooks) return cachedBooks;
  const candidates = [
    path.resolve(process.cwd(), '../frontend/public/data/bible/tamil-old.json'),
    path.resolve(process.cwd(), 'frontend/public/data/bible/tamil-old.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      cachedBooks = Array.isArray(raw) ? raw : raw.Book || raw.books || [];
      return cachedBooks!;
    }
  }
  return [];
}

export function getIstNowParts(now: Date = new Date()): { dateKey: string; hour: number; minute: number } {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export function getActiveVersePeriodDate(now: Date = new Date()): string {
  const { dateKey, hour } = getIstNowParts(now);
  if (hour >= 5) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return prev.toISOString().slice(0, 10);
}

export interface VersePoolEntry {
  bookIndex: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  verseText: string;
}

let cachedPool: VersePoolEntry[] | null = null;

export function getTamilVersePool(): VersePoolEntry[] {
  if (cachedPool) return cachedPool;
  const books = loadTamilBibleBooks();
  const pool: VersePoolEntry[] = [];
  for (let b = 0; b < books.length; b++) {
    const bookName = TAMIL_BOOK_NAMES[b] || `Book ${b + 1}`;
    const chaps = books[b]?.Chapter || [];
    for (let c = 0; c < chaps.length; c++) {
      const verses = chaps[c]?.Verse || [];
      for (let v = 0; v < verses.length; v++) {
        const verseText = String(verses[v]?.Verse || '').trim();
        if (!verseText || /[^\u0B80-\u0BFF\s.,;:!?'"()\-\u2013\u2014\u2018\u2019\u201C\u201D]/.test(verseText)) continue;
        pool.push({
          bookIndex: b,
          bookName,
          chapter: c + 1,
          verse: v + 1,
          reference: `${bookName} ${c + 1}:${v + 1}`,
          verseText,
        });
      }
    }
  }
  cachedPool = pool;
  return pool;
}

export function assignUniqueVersesForDate<T extends { userId: number; churchId: number }>(
  verseDate: string,
  members: T[],
  alreadyUsedRefs: Set<string> = new Set(),
  pool: VersePoolEntry[] = getTamilVersePool()
): Map<string, VersePoolEntry> {
  if (pool.length === 0) {
    throw new Error('Tamil Bible dataset not found.');
  }
  if (alreadyUsedRefs.size + members.length > pool.length) {
    throw new Error(
      `Insufficient unique Bible verses (${pool.length - alreadyUsedRefs.size} available for ${members.length} members).`
    );
  }
  const used = new Set(alreadyUsedRefs);
  const assignments = new Map<string, VersePoolEntry>();
  const dateSeed = Number(verseDate.replace(/-/g, '')) || 1;

  for (const m of members) {
    const key = `${m.churchId}:${m.userId}`;
    let idx = (dateSeed * 131 + m.userId * 31 + m.churchId * 97) % pool.length;
    let steps = 0;
    while (used.has(pool[idx].reference) && steps < pool.length) {
      idx = (idx + 1) % pool.length;
      steps++;
    }
    if (used.has(pool[idx].reference)) {
      throw new Error(`Unable to assign unique verse for ${key} on ${verseDate}.`);
    }
    used.add(pool[idx].reference);
    assignments.set(key, pool[idx]);
  }
  return assignments;
}

export async function selectOrGetDailyVerse(verseDate: string) {
  const existing = await prisma.dailyVerse.findUnique({ where: { verseDate } });
  const hasGarbledChars = existing && /[^\u0B80-\u0BFF\s.,;:!?'"()\-\u2013\u2014\u2018\u2019\u201C\u201D]/.test(existing.verseText || '');
  if (existing && !hasGarbledChars) return existing;
  if (existing && hasGarbledChars) {
    const cleanPool = getTamilVersePool();
    if (cleanPool.length > 0) {
      const pick = cleanPool[Math.floor(Math.random() * cleanPool.length)];
      return prisma.dailyVerse.update({
        where: { verseDate },
        data: {
          bookIndex: pick.bookIndex,
          bookName: pick.bookName,
          chapter: pick.chapter,
          verse: pick.verse,
          reference: pick.reference,
          verseText: pick.verseText,
        },
      });
    }
  }

  const books = loadTamilBibleBooks();
  if (books.length === 0) {
    throw new Error('Tamil Bible dataset not found.');
  }

  const recent = await prisma.dailyVerse.findMany({
    orderBy: { verseDate: 'desc' },
    take: 365,
    select: { reference: true },
  });
  const usedRefs = new Set(recent.map((r) => r.reference));

  // Deterministic seed from date, stepping forward if recently used
  const seed = Number(verseDate.replace(/-/g, '')) || Date.now();
  for (let offset = 0; offset < 500; offset++) {
    const bookIndex = (seed + offset * 7) % books.length;
    const chaps = books[bookIndex]?.Chapter || [];
    if (chaps.length === 0) continue;
    const chapIdx = (seed + offset * 13) % chaps.length;
    const verses = chaps[chapIdx]?.Verse || [];
    if (verses.length === 0) continue;
    const verseIdx = (seed + offset * 17) % verses.length;
    const verseText = String(verses[verseIdx]?.Verse || '').trim();
    if (!verseText) continue;

    const bookName = TAMIL_BOOK_NAMES[bookIndex] || `Book ${bookIndex + 1}`;
    const reference = `${bookName} ${chapIdx + 1}:${verseIdx + 1}`;
    if (usedRefs.has(reference) && offset < 400) continue;

    return prisma.dailyVerse.upsert({
      where: { verseDate },
      update: {},
      create: {
        verseDate,
        bookIndex,
        bookName,
        chapter: chapIdx + 1,
        verse: verseIdx + 1,
        reference,
        verseText,
      },
    });
  }

  throw new Error('Unable to select a Tamil Bible verse.');
}

export function selectVerseForMember(verseDate: string, userId: number, churchId: number) {
  const books = loadTamilBibleBooks();
  if (books.length === 0) return null;
  const baseSeed = (Number(verseDate.replace(/-/g, '')) || 1) + userId * 31 + churchId * 97;
  for (let offset = 0; offset < 200; offset++) {
    const bookIndex = (baseSeed + offset * 7) % books.length;
    const chaps = books[bookIndex]?.Chapter || [];
    if (chaps.length === 0) continue;
    const chapIdx = (baseSeed + offset * 13) % chaps.length;
    const verses = chaps[chapIdx]?.Verse || [];
    if (verses.length === 0) continue;
    const verseIdx = (baseSeed + offset * 17) % verses.length;
    const verseText = String(verses[verseIdx]?.Verse || '').trim();
    if (!verseText) continue;
    const bookName = TAMIL_BOOK_NAMES[bookIndex] || `Book ${bookIndex + 1}`;
    return {
      bookIndex,
      bookName,
      chapter: chapIdx + 1,
      verse: verseIdx + 1,
      reference: `${bookName} ${chapIdx + 1}:${verseIdx + 1}`,
      verseText,
    };
  }
  return null;
}

export async function runDailyVerseDelivery(verseDate: string): Promise<{ processed: number; delivered: number; failed: number }> {
  const daily = await selectOrGetDailyVerse(verseDate);
  const churches = await prisma.church.findMany({
    where: { isActive: true, registrationStatus: 'APPROVED' },
    select: { id: true },
  });

  let processed = 0;
  let delivered = 0;
  let failed = 0;

  const existingDeliveries = await prisma.dailyVerseDelivery.findMany({
    where: { verseDate },
    select: { churchId: true, userId: true, reference: true, status: true },
  });
  const usedRefs = new Set(existingDeliveries.map((d) => d.reference));
  const deliveredSet = new Set(
    existingDeliveries.filter((d) => d.status === 'DELIVERED').map((d) => `${d.churchId}:${d.userId}`)
  );
  const existingRefMap = new Map(existingDeliveries.map((d) => [`${d.churchId}:${d.userId}`, d.reference]));

  const memberUsers = await prisma.user.findMany({
    where: { role: { name: 'CHURCH_MEMBER' } },
    select: { id: true },
  });
  const memberUserIds = memberUsers.map((u) => u.id);

  const eligibleMembers: Array<{ churchId: number; userId: number }> = [];
  for (const church of churches) {
    const memberships = await prisma.memberChurch.findMany({
      where: { churchId: church.id, approvalStatus: 'APPROVED', isActive: true, userId: { in: memberUserIds } },
      select: { userId: true },
    });
    for (const m of memberships) {
      if (!m.userId) continue;
      const key = `${church.id}:${m.userId}`;
      if (!deliveredSet.has(key) && !existingRefMap.has(key)) {
        eligibleMembers.push({ churchId: church.id, userId: m.userId });
      }
    }
  }

  const newAssignments = assignUniqueVersesForDate(verseDate, eligibleMembers, usedRefs);
  const poolByRef = new Map(getTamilVersePool().map((v) => [v.reference, v]));

  for (const church of churches) {
    const memberships = await prisma.memberChurch.findMany({
      where: { churchId: church.id, approvalStatus: 'APPROVED', isActive: true, userId: { in: memberUserIds } },
      select: { userId: true },
    });

    for (const m of memberships) {
      if (!m.userId) continue;
      const existingDelivery = await prisma.dailyVerseDelivery.findUnique({
        where: { verseDate_churchId_userId: { verseDate, churchId: church.id, userId: m.userId } },
      });
      if (existingDelivery && existingDelivery.status === 'DELIVERED') {
        continue;
      }

      const key = `${church.id}:${m.userId}`;
      const assignedRef = existingDelivery?.reference || existingRefMap.get(key);
      const memberVerse =
        (assignedRef ? poolByRef.get(assignedRef) : undefined) ||
        newAssignments.get(key) ||
        selectVerseForMember(verseDate, m.userId, church.id) ||
        daily;
      const record =
        existingDelivery ||
        (await prisma.dailyVerseDelivery.create({
          data: {
            verseDate,
            churchId: church.id,
            userId: m.userId,
            memberId: m.userId,
            reference: memberVerse.reference,
            status: 'PENDING',
          },
        }));

      processed++;
      const title = 'இன்றைய வசனம்';
      const body = `${memberVerse.reference} — "${memberVerse.verseText.slice(0, 120)}"`;

      try {
        await prisma.notification.create({
          data: {
            churchId: church.id,
            userId: m.userId,
            title,
            message: body,
            channel: 'IN_APP',
            status: 'SENT',
          },
        });

        await sendPushToUser(
          m.userId,
          title,
          body,
          {
            type: 'DAILY_VERSE',
            verseDate,
            bookIndex: String(memberVerse.bookIndex),
            chapter: String(memberVerse.chapter),
            verse: String(memberVerse.verse),
          }
        );

        await prisma.dailyVerseDelivery.update({
          where: { id: record.id },
          data: {
            status: 'DELIVERED',
            attemptCount: { increment: 1 },
            deliveredAt: new Date(),
            failureReason: null,
          },
        });
        delivered++;
      } catch (err) {
        await prisma.dailyVerseDelivery.update({
          where: { id: record.id },
          data: {
            status: 'FAILED',
            attemptCount: { increment: 1 },
            failureReason: err instanceof Error ? err.message.slice(0, 250) : 'Delivery failed',
          },
        });
        failed++;
      }
    }
  }

  return { processed, delivered, failed };
}

let dailyVerseTimer: ReturnType<typeof setInterval> | null = null;
let lastAttemptedDate = '';

export function startDailyVerseScheduler(): void {
  if (dailyVerseTimer) return;

  const checkAndRun = async () => {
    try {
      const { dateKey, hour, minute } = getIstNowParts();
      // Trigger at 05:00 IST or recover missed 05:00 IST run on server restart
      if (hour > 5 || (hour === 5 && minute >= 0)) {
        if (lastAttemptedDate === dateKey) return;
        lastAttemptedDate = dateKey;
        const result = await runDailyVerseDelivery(dateKey);
        if (result.processed > 0) {
          console.log(`[DailyVerseScheduler] ${dateKey} IST:`, result);
        }
      }
    } catch (err) {
      console.error('[DailyVerseScheduler] error:', err);
    }
  };

  void checkAndRun();
  dailyVerseTimer = setInterval(() => {
    void checkAndRun();
  }, 60 * 1000);
}
