import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { AccountStatus, AccountType, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existingAdmin = await prisma.user.findFirst({
    where: { accountType: AccountType.PLATFORM_ADMIN },
    select: { id: true, username: true },
  });

  // This bootstrap is create-only: it must never reset a password after setup.
  if (existingAdmin) {
    console.log(`حساب الإدارة المركزية موجود بالفعل (@${existingAdmin.username})، ولم يتم تغيير بياناته.`);
    return;
  }

  const username = (process.env.PLATFORM_ADMIN_USERNAME || 'fouadbouki').trim();
  const password = process.env.PLATFORM_ADMIN_INITIAL_PASSWORD;

  if (!/^[\p{L}\p{N}_.-]{3,40}$/u.test(username)) {
    throw new Error('اسم مستخدم مالك المنصة غير صالح.');
  }
  if (!password || password.length < 8 || password.length > 72) {
    throw new Error('يجب ضبط PLATFORM_ADMIN_INITIAL_PASSWORD في متغيرات البيئة (من 8 إلى 72 حرفًا).');
  }

  const usernameOwner = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (usernameOwner) {
    throw new Error(`اسم المستخدم ${username} مستخدم بالفعل من حساب آخر.`);
  }

  await prisma.user.create({
    data: {
      username,
      passwordHash: await bcrypt.hash(password, 12),
      accountType: AccountType.PLATFORM_ADMIN,
      status: AccountStatus.ACTIVE,
    },
  });
  console.log(`تم إنشاء حساب مالك الإدارة المركزية (@${username}).`);
}

main()
  .catch((error) => {
    console.error('فشل إعداد حساب الإدارة المركزية:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
