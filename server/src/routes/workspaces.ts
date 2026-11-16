import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { findCatererProfileByUserId } from '../repositories/caterers.js';

const router = Router();

// GET /api/me/workspaces — returns the current user's available workspaces
// A workspace is either their customer context or their caterer business(es)
const getWorkspaces = asyncHandler(async (req, res) => {
  const userId = req.user!.id;
  const role = req.user!.role;
  const workspaces: Array<{ type: 'customer' | 'caterer'; businessName?: string; moderationStatus?: string }> = [];

  // Every non-admin user can have a customer workspace
  if (role === 'CUSTOMER' || role === 'CATERER') {
    workspaces.push({ type: 'customer' });
  }

  // Check if this user owns a caterer profile
  const catererProfile = await findCatererProfileByUserId(userId);
  if (catererProfile) {
    workspaces.push({
      type: 'caterer',
      businessName: catererProfile.business_name,
      moderationStatus: catererProfile.moderation_status,
    });
  }

  res.json({ data: { workspaces } });
});

router.get('/', requireAuth, getWorkspaces);
router.get('/workspaces', requireAuth, getWorkspaces);

export default router;
