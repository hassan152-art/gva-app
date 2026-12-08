/**
 * Orphan (signed in with code + PIN): their own months — when the sponsor's
 * money came in and when the Gaza team handed it over, with the photo.
 *
 *   GET /orphan/statement
 */
import { Router } from 'express';
import { queryOne } from '../db/index.js';
import { requireAuth, requireRole, asyncRoute } from '../lib/auth.js';
import { orphanStatement } from '../services/disbursements.js';

const router = Router();
router.use(requireAuth, requireRole('orphan'));

router.get(
  '/statement',
  asyncRoute(async (req, res) => {
    const u = await queryOne("SELECT orphan_id FROM users WHERE id = $1 AND role = 'orphan'", [req.user.id]);
    if (!u?.orphan_id) return res.status(404).json({ error: 'This login is not linked to a child' });
    res.json(await orphanStatement(u.orphan_id));
  }),
);

export default router;
