import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { AccountStatus, AccountType, KindergartenStatus, MembershipStatus } from '@prisma/client';
import { prisma } from '../prisma';
import { requireAuth, requirePlatformAdmin, type AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../asyncHandler';

const router = Router();
const commonSchema = {
  username: z.string().trim().min(3).max(40).regex(/^[\p{L}\p{N}_.-]+$/u, 'اسم المستخدم يحتوي على رموز غير مسموحة.'),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(8).max(72),
};

const parentSchema = z.object({
  ...commonSchema,
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  birthDate: z.string().optional().or(z.literal('')),
  address: z.string().trim().max(250).optional(),
  wilaya: z.string().trim().min(2).max(80),
  municipality: z.string().trim().min(2).max(80),
});

const institutionSchema = z.object({
  ...commonSchema,
  kindergartenName: z.string().trim().min(2).max(140),
  managerName: z.string().trim().min(3).max(140),
  address: z.string().trim().min(5).max(250),
  wilaya: z.string().trim().min(2).max(80),
  municipality: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1500).optional(),
  workHours: z.string().trim().max(120).optional(),
  services: z.string().trim().max(600).optional(),
});

const employeeSchema = z.object({
  ...commonSchema,
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  profession: z.string().trim().max(100).optional(),
});

function makeSlug(value: string) {
  const base = value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'kindergarten';
  return `${base}-${Math.random().toString(36).slice(2, 7)}`;
}

function setSession(res: any, user: { id: string; accountType: AccountType }) {
  const token = jwt.sign({ userId: user.id, accountType: user.accountType }, process.env.JWT_SECRET!, { expiresIn: '7d' });
  res.cookie('roddati_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function writeAudit(userId: string, action: string, entityType: string, entityId?: string) {
  await prisma.auditLog.create({ data: { userId, action, entityType, entityId } }).catch(() => undefined);
}

router.post('/register/parent', asyncHandler(async (req, res) => {
  const parsed = parentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'يرجى مراجعة البيانات.' });
  const data = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        username: data.username,
        phone: data.phone,
        email: data.email || null,
        passwordHash,
        accountType: AccountType.PARENT,
        status: AccountStatus.ACTIVE,
        parentProfile: { create: {
          firstName: data.firstName, lastName: data.lastName,
          birthDate: data.birthDate ? new Date(data.birthDate) : null,
          address: data.address || null, wilaya: data.wilaya, municipality: data.municipality,
        } },
      },
      select: { id: true, username: true, accountType: true, status: true },
    });
    setSession(res, user);
    await writeAudit(user.id, 'ACCOUNT_REGISTERED', 'User', user.id);
    return res.status(201).json({ message: 'تم إنشاء حساب الولي بنجاح.', user });
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json({ message: 'اسم المستخدم أو البريد أو رقم الهاتف مستخدم مسبقًا.' });
    console.error(error);
    return res.status(500).json({ message: 'تعذر إنشاء الحساب حاليًا.' });
  }
}));

router.post('/register/institution', asyncHandler(async (req, res) => {
  const parsed = institutionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'يرجى مراجعة البيانات.' });
  const data = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(data.password, 12);
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: data.username, phone: data.phone, email: data.email || null,
          passwordHash, accountType: AccountType.INSTITUTION, status: AccountStatus.PENDING,
        },
      });
      const kindergarten = await tx.kindergarten.create({
        data: {
          ownerUserId: user.id, name: data.kindergartenName, slug: makeSlug(data.kindergartenName),
          managerName: data.managerName, phone: data.phone, email: data.email || null,
          address: data.address, wilaya: data.wilaya, municipality: data.municipality,
          description: data.description || null, workHours: data.workHours || null,
          services: data.services || null, status: KindergartenStatus.PENDING_REVIEW,
          publicVisible: false,
        },
      });
      await tx.kindergartenMembership.create({
        data: { userId: user.id, kindergartenId: kindergarten.id, role: 'OWNER', status: MembershipStatus.ACTIVE },
      });
      await tx.auditLog.create({ data: { userId: user.id, kindergartenId: kindergarten.id, action: 'INSTITUTION_REGISTERED', entityType: 'Kindergarten', entityId: kindergarten.id } });
      return { user: { id: user.id, username: user.username, accountType: user.accountType, status: user.status }, kindergarten };
    });
    setSession(res, result.user);
    return res.status(201).json({ message: 'تم استلام طلب تسجيل الروضة. الحساب قيد مراجعة الإدارة المركزية.', ...result });
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json({ message: 'اسم المستخدم أو البريد أو رقم الهاتف مستخدم مسبقًا.' });
    console.error(error);
    return res.status(500).json({ message: 'تعذر إرسال طلب المؤسسة حاليًا.' });
  }
}));

router.post('/register/employee', asyncHandler(async (req, res) => {
  const parsed = employeeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'يرجى مراجعة البيانات.' });
  const data = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        username: data.username, phone: data.phone, email: data.email || null,
        passwordHash, accountType: AccountType.EMPLOYEE, status: AccountStatus.PENDING,
        employeeProfile: { create: { firstName: data.firstName, lastName: data.lastName, profession: data.profession || null } },
      },
      select: { id: true, username: true, accountType: true, status: true },
    });
    setSession(res, user);
    await writeAudit(user.id, 'EMPLOYEE_ACCOUNT_REGISTERED', 'User', user.id);
    return res.status(201).json({ message: 'تم إنشاء الحساب. يجب الانضمام إلى روضة عبر دعوة أو طلب انضمام قبل استخدام مساحة العمل.', user });
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json({ message: 'اسم المستخدم أو البريد أو رقم الهاتف مستخدم مسبقًا.' });
    console.error(error);
    return res.status(500).json({ message: 'تعذر إنشاء الحساب حاليًا.' });
  }
}));

router.post('/login', asyncHandler(async (req, res) => {
  const schema = z.object({ identifier: z.string().trim().min(3), password: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'أدخل اسم المستخدم أو البريد أو الهاتف وكلمة المرور.' });
  const { identifier, password } = parsed.data;
  const user = await prisma.user.findFirst({
    where: { OR: [{ username: identifier }, { email: identifier }, { phone: identifier }] },
    select: { id: true, username: true, accountType: true, status: true, passwordHash: true },
  });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'بيانات الدخول غير صحيحة.' });
  if (user.status === AccountStatus.SUSPENDED) return res.status(403).json({ message: 'هذا الحساب موقوف. يرجى التواصل مع الإدارة.' });
  setSession(res, user);
  await writeAudit(user.id, 'LOGIN_SUCCESS', 'User', user.id);
  return res.json({ message: 'تم تسجيل الدخول بنجاح.', user: { id: user.id, username: user.username, accountType: user.accountType, status: user.status } });
}));

router.post('/admin/change-credentials', requireAuth, requirePlatformAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1).max(72),
    newUsername: z.string().trim().min(3).max(40).regex(/^[\p{L}\p{N}_.-]+$/u, 'اسم المستخدم يحتوي على رموز غير مسموحة.'),
    newPassword: z.string().min(8).max(72),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'يرجى مراجعة البيانات الجديدة.' });

  const admin = await prisma.user.findUnique({ where: { id: req.auth!.userId }, select: { id: true, username: true, passwordHash: true, accountType: true } });
  if (!admin || admin.accountType !== AccountType.PLATFORM_ADMIN) return res.status(403).json({ message: 'هذه العملية مخصصة لمالك الإدارة المركزية.' });
  if (!(await bcrypt.compare(parsed.data.currentPassword, admin.passwordHash))) {
    return res.status(400).json({ message: 'كلمة المرور الحالية غير صحيحة.' });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: admin.id },
      data: {
        username: parsed.data.newUsername,
        passwordHash: await bcrypt.hash(parsed.data.newPassword, 12),
      },
      select: { id: true, username: true, accountType: true, status: true },
    });
    await writeAudit(admin.id, 'PLATFORM_ADMIN_CREDENTIALS_CHANGED', 'User', admin.id);
    setSession(res, updated);
    return res.json({ message: 'تم تحديث بيانات دخول الإدارة المركزية بنجاح.', user: updated });
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json({ message: 'اسم المستخدم الجديد مستخدم بالفعل. اختر اسمًا آخر.' });
    throw error;
  }
}));

router.post('/logout', (_req, res) => {
  res.clearCookie('roddati_session', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
  return res.json({ message: 'تم تسجيل الخروج.' });
});

router.get('/me', requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    select: {
      id: true, username: true, email: true, phone: true, accountType: true, status: true,
      parentProfile: true, employeeProfile: true,
      memberships: { where: { status: MembershipStatus.ACTIVE }, include: { kindergarten: { select: { id: true, name: true, status: true, slug: true } } } },
    },
  });
  if (!user) return res.status(401).json({ message: 'الحساب غير موجود.' });
  return res.json({ user });
}));

export default router;
