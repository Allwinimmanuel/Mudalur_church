import { prisma } from '../lib/prisma';

const VERIFIED_USER_IDS = [2, 4, 576];

async function main() {
  const dryRun = !process.argv.includes('--apply');
  console.log(`[Backfill] Mode: ${dryRun ? 'DRY RUN (no changes)' : 'APPLY'}`);

  const existingChurch = await prisma.church.findUnique({ where: { churchCode: 'CH001' } });
  const eligibleUsers = await prisma.user.findMany({
    where: {
      id: { in: VERIFIED_USER_IDS },
      member: {
        status: 'ACTIVE',
        memberCode: { startsWith: 'CSIM-' },
      },
    },
    include: { member: true },
    orderBy: { id: 'asc' },
  });

  console.log(`[Backfill] CH001 exists: ${Boolean(existingChurch)}`);
  console.log(`[Backfill] Eligible verified users found: ${eligibleUsers.length}`);
  for (const u of eligibleUsers) {
    console.log(`  - User #${u.id} | ${u.member?.fullName} | ${u.member?.memberCode}`);
  }

  if (dryRun) {
    console.log('[Backfill] Dry-run complete. Re-run with --apply when ready.');
    return;
  }

  const church =
    existingChurch ||
    (await prisma.church.create({
      data: {
        churchCode: 'CH001',
        name: 'C.S.I. St. Michael & All Angels Church, Mudalur',
        denomination: 'CSI',
        state: 'Tamil Nadu',
        district: 'Thoothukudi',
        city: 'Mudalur',
        isActive: true,
      },
    }));

  let created = 0;
  for (const u of eligibleUsers) {
    const exists = await prisma.memberChurch.findUnique({
      where: { userId_churchId: { userId: u.id, churchId: church.id } },
    });
    if (!exists) {
      await prisma.memberChurch.create({
        data: {
          userId: u.id,
          churchId: church.id,
          membershipType: 'PRIMARY',
          membershipNo: u.member?.memberCode || null,
          approvalStatus: 'APPROVED',
          isActive: true,
        },
      });
      created++;
    }
  }
  console.log(`[Backfill] Created ${created} PRIMARY APPROVED memberships for CH001.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
