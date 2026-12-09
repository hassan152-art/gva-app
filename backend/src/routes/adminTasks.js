/**
 * Admin: tasks for children.
 *
 *   GET    /admin/tasks?status=&list=&q=&orphanId=
 *   POST   /admin/tasks            { orphanIds?, list?, title, details?, dueDate?, shareWithSponsor? }
 *   PATCH  /admin/tasks/:id        { status: approved|returned, adminNote?, shareWithSponsor? }
 *   DELETE /admin/tasks/:id
 */
import { Router } from 'express';
import { requireAuth, asyncRoute } from '../lib/auth.js';
import { requireAdmin } from '../lib/requireAdmin.js';
import { createTasks, deleteTask, listTasks, reviewTask } from '../services/orphanTasks.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const STATUSES = new Set(['open', 'submitted', 'approved', 'returned']);

router.get(
  '/',
  asyncRoute(async (req, res) => {
    res.json(
      await listTasks({
        status: STATUSES.has(req.query.status) ? req.query.status : null,
        q: req.query.q,
        list: req.query.list,
        orphanId: /^\d+$/.test(String(req.query.orphanId || '')) ? req.query.orphanId : null,
      }),
    );
  }),
);

router.post(
  '/',
  asyncRoute(async (req, res) => {
    res.status(201).json(await createTasks({ ...(req.body || {}), userId: req.user.id }));
  }),
);

router.patch(
  '/:id',
  asyncRoute(async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'Task not found' });
    res.json(await reviewTask(req.params.id, req.body || {}, req.user.id));
  }),
);

router.delete(
  '/:id',
  asyncRoute(async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'Task not found' });
    res.json(await deleteTask(req.params.id));
  }),
);

export default router;
