import { prisma } from '../lib/prisma';

const EXPECTED_QA_HOST = 'church-connect-qa-db-church-connect-qa-db.d.aivencloud.com';
const EXPECTED_QA_DB = 'defaultdb';

async function main() {
  if (process.env.NODE_ENV !== 'staging') {
    throw new Error('SAFETY ABORT: seedQaDb.ts requires NODE_ENV=staging');
  }

  const rawUrl = process.env.DATABASE_URL || '';
  if (!rawUrl) {
    throw new Error('SAFETY ABORT: DATABASE_URL is required');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('SAFETY ABORT: Invalid DATABASE_URL format');
  }

  const dbName = parsed.pathname.replace(/^\//, '');
  if (parsed.hostname !== EXPECTED_QA_HOST || dbName !== EXPECTED_QA_DB) {
    throw new Error(
      `SAFETY ABORT: seedQaDb.ts can ONLY run against ${EXPECTED_QA_HOST}/${EXPECTED_QA_DB}`
    );
  }

  // 1. Ensure baseline roles exist
  const roleNames = ['SUPER_ADMIN', 'CHURCH_ADMIN', 'CHURCH_MEMBER'] as const;
  for (const name of roleNames) {
    await prisma.userRole.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} role` },
    });
  }

  // 2. Safely upsert baseline churches CH001 & CH002 without overwriting existing data
  await prisma.church.upsert({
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
      registrationStatus: 'APPROVED',
      isActive: true,
    },
  });

  await prisma.church.upsert({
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
      registrationStatus: 'APPROVED',
      isActive: true,
    },
  });

  console.log('QA baseline seed complete (roles + CH001 + CH002).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
