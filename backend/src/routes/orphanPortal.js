/**
 * Orphan (signed in with code + PIN): their own months — when the sponsor's
 * money came in and when the Gaza team handed it over, with the photo — and
 * the tasks the team gave them.
 *
 *   GET  /orphan/statement
 *   GET  /orphan/tasks
 *   POST /orphan/tasks/:id/answer   (text + optional photo/PDF "attachment")
 */
import { Router } from 'express';
import { queryOne } from '../db/index.js';
import { requireAuth, requireRole, asyncRoute } from '../lib/auth.js';
import { singleFile, storeUpload } from '../lib/fileUpload.js';
import { orphanStatement } from '../services/disbursements.js';
import { answerTask, orphanTasks, sponsorForOrphan } from '../services/orphanTasks.js';

const router = Router();
router.use(requireAuth, requireRole('orphan'));

async function myChild(req, res) {
  const u = await queryOne("SELECT orphan_id FROM users WHERE id = $1 AND role = 'orphan'", [req.user.id]);
  if (!u?.orphan_id) {
    res.status(404).json({ error: 'This login is not linked to a child' });
    return null;
  }
  return u.orphan_id;
}

router.get(
  '/statement',
  asyncRoute(async (req, res) => {
    const orphanId = await myChild(req, res);
    if (!orphanId) return;
    const st = await orphanStatement(orphanId);
    res.json({ ...st, sponsor: await sponsorForOrphan(orphanId) });
  }),
);

router.get(
  '/tasks',
  asyncRoute(async (req, res) => {
    const orphanId = await myChild(req, res);
    if (!orphanId) return;
    res.json(await orphanTasks(orphanId));
  }),
);

router.post(
  '/tasks/:id/answer',
  singleFile('attachment'),
  asyncRoute(async (req, res) => {
    const orphanId = await myChild(req, res);
    if (!orphanId) return;
    const url = await storeUpload(req);
    const task = await answerTask(orphanId, req.params.id, { text: req.body?.text, url });
    res.json({ task, message: 'Sent. The team will check it.' });
  }),
);

export default router;
