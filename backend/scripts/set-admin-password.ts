import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma';

async function main() {
  const userId = Number(process.argv[2]);
  const newPassword = process.argv[3];
  if (!Number.isInteger(userId) || userId <= 0 || !newPassword || newPassword.length < 8) {
    console.error('Usage: npx ts-node scripts/set-admin-password.ts <userId> <newPassword(min 8 chars)>');
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });
  if (!user || !['SUPER_ADMIN', 'CHURCH_ADMIN'].includes(user.role.name)) {
    console.error('Target user not found or does not have an administrative role.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });
  console.log(`Password hash updated for ${user.role.name} user ID ${user.id}.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
