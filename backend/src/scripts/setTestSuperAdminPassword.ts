import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run test password script in production.');
  }
  const pw = process.env.TEST_SUPERADMIN_PASSWORD;
  if (!pw || pw.length < 8) {
    throw new Error('TEST_SUPERADMIN_PASSWORD env var (>= 8 chars) is required.');
  }
  const hash = await bcrypt.hash(pw, 10);
  const res = await prisma.user.updateMany({
    where: { phone: '+919000000001' },
    data: { fullName: 'superadmin', passwordHash: hash, isActive: true },
  });
  console.log('Updated superadmin@test.local count:', res.count);
}

main()
  .catch((e) => { console.error(e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
