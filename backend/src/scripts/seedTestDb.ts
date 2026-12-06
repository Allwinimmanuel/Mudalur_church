import { prisma } from '../lib/prisma';

async function main() {
  const url = process.env.DATABASE_URL || '';
  if (!url.includes('127.0.0.1:3307/church_connect_test')) {
    throw new Error('SAFETY ABORT: seedTestDb.ts can ONLY run against 127.0.0.1:3307/church_connect_test');
  }

  // 1. Ensure roles exist
  const roleNames = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'CHURCH_MEMBER'] as const;
  const roles: Record<string, number> = {};
  for (const name of roleNames) {
    const r = await prisma.userRole.upsert({
      where: { name },
      update: {},
      create: { name, description: `Test ${name} role` },
    });
    roles[name] = r.id;
  }

  // 2. Upsert CH001 & CH002
  const ch1 = await prisma.church.upsert({
    where: { churchCode: 'CH001' },
    update: {},
    create: {
      churchCode: 'CH001',
      name: 'CSI Mudalur Test Church',
      denomination: 'CSI',
      state: 'Tamil Nadu',
      district: 'Thoothukudi',
      city: 'Mudalur',
      pastorName: 'Rev. Test Pastor One',
      isActive: true,
    },
  });

  const ch2 = await prisma.church.upsert({
    where: { churchCode: 'CH002' },
    update: {},
    create: {
      churchCode: 'CH002',
      name: 'Sample Test Church Coimbatore',
      denomination: 'CSI',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      city: 'Coimbatore',
      pastorName: 'Rev. Test Pastor Two',
      isActive: true,
    },
  });

  // 3. Create synthetic users (idempotent via memberCode)
  const ensureUser = async (
    memberCode: string,
    fullName: string,
    email: string,
    phone: string,
    roleName: 'SUPER_ADMIN' | 'CHURCH_ADMIN' | 'CHURCH_MEMBER'
  ) => {
    const existingMember = await prisma.member.findUnique({ where: { memberCode } });
    if (existingMember?.userId) return existingMember.userId;

    const user = await prisma.user.create({
      data: { roleId: roles[roleName], fullName, phone, isActive: true },
    });
    await prisma.member.create({
      data: {
        userId: user.id,
        memberCode,
        fullName,
        email,
        phone,
        status: 'ACTIVE',
      },
    });
    return user.id;
  };

  const superAdminId = await ensureUser('TEST-SA-001', 'Test Super Admin', 'superadmin@test.local', '+919000000001', 'SUPER_ADMIN');
  const admin1Id = await ensureUser('TEST-ADM-001', 'Test Admin CH001', 'admin1@test.local', '+919000000002', 'CHURCH_ADMIN');
  const admin2Id = await ensureUser('TEST-ADM-002', 'Test Admin CH002', 'admin2@test.local', '+919000000003', 'CHURCH_ADMIN');
  const member1Id = await ensureUser('TEST-MEM-001', 'Test Member One', 'member1@test.local', '+919000000004', 'CHURCH_MEMBER');
  const member2Id = await ensureUser('TEST-MEM-002', 'Test Member Two', 'member2@test.local', '+919000000005', 'CHURCH_MEMBER');

  // 4. Upsert MemberChurch records (APPROVED & PENDING)
  const ensureMembership = async (
    userId: number,
    churchId: number,
    membershipType: 'PRIMARY' | 'SECONDARY',
    approvalStatus: 'APPROVED' | 'PENDING'
  ) => {
    await prisma.memberChurch.upsert({
      where: { userId_churchId: { userId, churchId } },
      update: {},
      create: { userId, churchId, membershipType, approvalStatus, isActive: true },
    });
  };

  await ensureMembership(admin1Id, ch1.id, 'PRIMARY', 'APPROVED');
  await ensureMembership(admin2Id, ch2.id, 'PRIMARY', 'APPROVED');
  await ensureMembership(member1Id, ch1.id, 'PRIMARY', 'APPROVED');
  await ensureMembership(member1Id, ch2.id, 'SECONDARY', 'APPROVED');
  await ensureMembership(member2Id, ch2.id, 'PRIMARY', 'PENDING');

  // 5. Sample Order of Service for CH001 & CH002
  const oosCount = await prisma.orderOfService.count();
  if (oosCount === 0) {
    await prisma.orderOfService.create({
      data: {
        churchId: ch1.id,
        title: 'CH001 Sunday Morning Worship',
        serviceDate: new Date(),
        serviceTime: '09:00 AM',
        status: 'PUBLISHED',
        items: { create: [{ sortOrder: 1, itemType: 'OPENING PRAYER', title: 'Invocation', assignedPerson: 'Test Pastor One' }] },
      },
    });
    await prisma.orderOfService.create({
      data: {
        churchId: ch2.id,
        title: 'CH002 Sunday Evening Worship',
        serviceDate: new Date(),
        serviceTime: '06:00 PM',
        status: 'PUBLISHED',
        items: { create: [{ sortOrder: 1, itemType: 'SERMON', title: 'Test Sermon', assignedPerson: 'Test Pastor Two' }] },
      },
    });
  }

  console.log('SEED_COMPLETE', {
    churches: await prisma.church.count(),
    users: await prisma.user.count(),
    memberships: await prisma.memberChurch.count(),
    ordersOfService: await prisma.orderOfService.count(),
    superAdminId,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
