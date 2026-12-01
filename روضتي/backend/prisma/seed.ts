import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { AccountStatus, AccountType, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const plans = [
    { name: 'الخطة الأساسية', priceDzd: 2500, durationDays: 30, maxChildren: 40, maxEmployees: 5, storageMb: 2048, features: ['ملفات الأطفال', 'الحضور والغياب', 'إدارة الأولياء', 'تقارير أساسية'] },
    { name: 'الخطة الاحترافية', priceDzd: 4500, durationDays: 30, maxChildren: 120, maxEmployees: 15, storageMb: 10240, features: ['جميع مزايا الأساسية', 'المالية والفواتير', 'الأنشطة والتقييمات', 'صلاحيات متقدمة'] },
    { name: 'الخطة المتقدمة', priceDzd: 7500, durationDays: 30, maxChildren: 300, maxEmployees: 40, storageMb: 30720, features: ['جميع مزايا الاحترافية', 'تقارير متقدمة', 'مخزون ومحاسبة', 'مساحة تخزين أكبر'] },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { id: `seed-${plan.name.replace(/\s/g, '-')}` },
      update: { ...plan, priceDzd: plan.priceDzd },
      create: { id: `seed-${plan.name.replace(/\s/g, '-')}`, ...plan, priceDzd: plan.priceDzd },
    });
  }
  // إنشاء مالك المنصة لأول مرة فقط. كلمة المرور مخزنة هنا بصيغة bcrypt hash،
  // ولا يعيد seed تعيينها لاحقًا حتى لا يلغي تغيير المستخدم لكلمة مروره.
  const existingPlatformAdmin = await prisma.user.findFirst({
    where: { accountType: AccountType.PLATFORM_ADMIN },
    select: { id: true, username: true },
  });

  if (!existingPlatformAdmin) {
    const adminUsername = (process.env.PLATFORM_ADMIN_USERNAME || 'fouadbouki').trim();
    const initialPassword = process.env.PLATFORM_ADMIN_INITIAL_PASSWORD;
    if (!initialPassword || initialPassword.length < 8 || initialPassword.length > 72) {
      throw new Error('اضبط PLATFORM_ADMIN_INITIAL_PASSWORD في backend/.env قبل إنشاء حساب الإدارة المركزية.');
    }
    const usernameOwner = await prisma.user.findUnique({ where: { username: adminUsername }, select: { id: true } });
    if (usernameOwner) {
      throw new Error(`اسم المستخدم ${adminUsername} مستخدم من حساب آخر. غيّر الحساب المتعارض قبل إنشاء مالك المنصة.`);
    }

    await prisma.user.create({
      data: {
        username: adminUsername,
        passwordHash: await bcrypt.hash(initialPassword, 12),
        accountType: AccountType.PLATFORM_ADMIN,
        status: AccountStatus.ACTIVE,
      },
    });
    console.log('تم إنشاء حساب مالك الإدارة المركزية الأولي. غيّر كلمة المرور بعد أول تسجيل دخول.');
  } else {
    console.log(`حساب الإدارة المركزية موجود بالفعل (@${existingPlatformAdmin.username})، ولم يتم تغيير بياناته.`);
  }

  console.log('تم تجهيز الخطط الافتراضية. الأسعار تجريبية وقابلة للتعديل من الإدارة.');
}

main().catch((error) => { console.error(error); process.exit(1); }).finally(async () => prisma.$disconnect());
