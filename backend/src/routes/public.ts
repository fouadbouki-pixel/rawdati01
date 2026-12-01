import { Router } from 'express';
import { KindergartenStatus } from '@prisma/client';
import { prisma } from '../prisma';
import { asyncHandler } from '../asyncHandler';

const router = Router();

router.get('/kindergartens', asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const wilaya = typeof req.query.wilaya === 'string' ? req.query.wilaya.trim() : '';
  const rows = await prisma.kindergarten.findMany({
    where: {
      status: KindergartenStatus.APPROVED,
      publicVisible: true,
      ...(wilaya ? { wilaya } : {}),
      ...(q ? { OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { municipality: { contains: q, mode: 'insensitive' } },
        { wilaya: { contains: q, mode: 'insensitive' } },
      ] } : {}),
    },
    select: { id: true, name: true, slug: true, wilaya: true, municipality: true, description: true, logoUrl: true, address: true, phone: true },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  return res.json({ kindergartens: rows });
}));

router.get('/kindergartens/:slug', asyncHandler(async (req, res) => {
  const kindergarten = await prisma.kindergarten.findFirst({
    where: { slug: req.params.slug, status: KindergartenStatus.APPROVED, publicVisible: true },
    select: { name: true, slug: true, wilaya: true, municipality: true, description: true, logoUrl: true, address: true, phone: true, workHours: true, services: true },
  });
  if (!kindergarten) return res.status(404).json({ message: 'لم نعثر على هذه الروضة.' });
  return res.json({ kindergarten });
}));

export default router;
