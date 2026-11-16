import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';
import { securityHeaders } from './middleware/headers.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { agreementsRouter } from './routes/agreements.js';
import { authRouter } from './routes/auth.js';
import { caterersRouter } from './routes/caterers.js';
import { enquiriesRouter } from './routes/enquiries.js';
import { eventsRouter } from './routes/events.js';
import { healthRouter } from './routes/health.js';
import { quotationsRouter } from './routes/quotations.js';
import { adminRouter } from './routes/admin.js';
import notificationsRouter from './routes/notifications.js';
import workspacesRouter from './routes/workspaces.js';

export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeaders());

  app.use(
    cors({
      origin: env.clientOrigin,
      credentials: true,
    })
  );
  app.use('/api/caterers/profile/image', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  app.use('/uploads', express.static(uploadsDir));

  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: () => env.nodeEnv === 'test',
    })
  );

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/caterers', caterersRouter);
  app.use('/api/events', eventsRouter);

  app.use('/api/enquiries', enquiriesRouter);
  app.use('/api/quotations', quotationsRouter);
  app.use('/api/agreements', agreementsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/me', workspacesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
