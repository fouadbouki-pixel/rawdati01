import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type AuthPayload = { userId: string; accountType: string };
export type AuthRequest = Request & { auth?: AuthPayload };

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.roddati_session;
  if (!token) return res.status(401).json({ message: 'يرجى تسجيل الدخول أولاً.' });

  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET!) as AuthPayload;
    next();
  } catch {
    return res.status(401).json({ message: 'انتهت الجلسة، يرجى تسجيل الدخول مجددًا.' });
  }
}


export function requirePlatformAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.auth?.accountType !== 'PLATFORM_ADMIN') {
    return res.status(403).json({ message: 'هذه الصفحة مخصصة للإدارة المركزية فقط.' });
  }
  next();
}
