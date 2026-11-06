import { Router } from 'express';

import { requireAuth } from '../middleware/auth.js';
import * as notifRepo from '../repositories/notifications.js';

const router = Router();

/** GET /api/notifications — list up to 30 latest + unread count */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [notifications, unreadCount] = await Promise.all([
      notifRepo.listNotifications(userId),
      notifRepo.countUnread(userId),
    ]);
    res.json({ data: { notifications, unreadCount } });
  } catch (err) {
    next(err);
  }
});

/** PUT /api/notifications/:id/read — mark one notification read */
router.put('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const notifId = Number(req.params.id);
    if (!Number.isInteger(notifId) || notifId < 1) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid notification id.' } });
      return;
    }
    const updated = await notifRepo.markRead(notifId, req.user!.id);
    if (!updated) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notification not found.' } });
      return;
    }
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

/** PUT /api/notifications/read-all — mark all read */
router.put('/read-all', requireAuth, async (req, res, next) => {
  try {
    await notifRepo.markAllRead(req.user!.id);
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

export default router;
