import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth';
import publicRoutes from './routes/public';
import { prisma } from './prisma';

const app = express();
const port = Number(process.env.PORT || process.env.API_PORT || 4000);
app.set('trust proxy', 1);

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

app.disable('x-powered-by');
app.use(helmet());
if (process.env.NODE_ENV !== 'production') {
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173', credentials: true }));
} else if (process.env.FRONTEND_ORIGIN) {
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN.split(',').map((value) => value.trim()), credentials: true }));
}
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({ status: 'ok', database: 'connected' });
  } catch {
    return res.status(503).json({ status: 'degraded', database: 'disconnected' });
  }
});

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'محاولات كثيرة. يرجى الانتظار قليلًا ثم المحاولة مجددًا.' } });
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/public', publicRoutes);

// Unknown API routes must return JSON instead of the frontend index page.
app.use('/api', (_req, res) => res.status(404).json({ message: 'مسار API غير موجود.' }));

// In production, serve the React build from the same domain as the API.
// This avoids exposing a separate localhost API URL in the public website.
const frontendCandidates = [
  path.resolve(process.cwd(), '../frontend/dist'),
  path.resolve(process.cwd(), 'frontend/dist'),
  path.resolve(__dirname, '../../../frontend/dist'),
  path.resolve(__dirname, '../../frontend/dist'),
];
const frontendDist = frontendCandidates.find((candidate) => existsSync(path.join(candidate, 'index.html')));
if (frontendDist) {
  app.use(express.static(frontendDist, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
} else if (process.env.NODE_ENV === 'production') {
  console.error('Frontend build not found. Run the root build command before starting the web service.');
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  return res.status(500).json({ message: 'حدث خطأ غير متوقع في الخادم.' });
});

const server = app.listen(port, () => console.log(`Roddati web service listening on port ${port}`));

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
