import { prisma } from '../lib/prisma';

async function main() {
  const dryRun = !process.argv.includes('--apply');
  console.log(`[Backfill] Mode: ${dryRun ? 'DRY RUN (no changes)' : 'APPLY'}`);

  const existingChurch = await prisma.church.findUnique({ where: { churchCode: 'CH001' } });
  const totalUsers = await prisma.user.count();
  const existingMemberships = await prisma.memberChurch.count();

  console.log(`[Backfill] CH001 exists: ${Boolean(existingChurch)}`);
  console.log(`[Backfill] Total users in DB: ${totalUsers}`);
  console.log(`[Backfill] Existing MemberChurch rows: ${existingMemberships}`);

  if (dryRun) {
    console.log('[Backfill] Dry-run complete. Re-run with --apply when approved.');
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

  const users = await prisma.user.findMany({ select: { id: true } });
  let created = 0;
  for (const u of users) {
    const exists = await prisma.memberChurch.findUnique({
      where: { userId_churchId: { userId: u.id, churchId: church.id } },
    });
    if (!exists) {
      await prisma.memberChurch.create({
        data: {
          userId: u.id,
          churchId: church.id,
          membershipType: 'PRIMARY',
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
