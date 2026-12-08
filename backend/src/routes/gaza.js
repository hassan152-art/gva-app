/**
 * Gaza team (and admins): record that a child received the money, with proof.
 *
 *   GET    /gaza/children?year=&month=&q=&list=&only=todo|done
 *   GET    /gaza/disbursements?year=&month=&orphanId=
 *   POST   /gaza/disbursements      multipart or JSON: orphanId, year, month, amount?, currency?, receivedOn?, note?, proof
 *   DELETE /gaza/disbursements/:id  (own upload, same day; admins any time)
 */
import { Router } from 'express';
import { requireAuth, requireRole, asyncRoute } from '../lib/auth.js';
import { singleFile, storeUpload } from '../lib/fileUpload.js';
import { createDisbursement, deleteDisbursement, gazaMonthList, listDisbursements } from '../services/disbursements.js';

const router = Router();
router.use(requireAuth, requireRole('gaza_team', 'admin'));

function yearMonth(q) {
  const now = new Date();
  const year = Number.parseInt(String(q.year || ''), 10) || now.getFullYear();
  const m = Number.parseInt(String(q.month || ''), 10);
  return { year, month: m >= 1 && m <= 12 ? m : now.getMonth() + 1 };
}

router.get(
  '/children',
  asyncRoute(async (req, res) => {
    const { year, month } = yearMonth(req.query);
    res.json(await gazaMonthList({ year, month, q: req.query.q, list: req.query.list, only: req.query.only }));
  }),
);

router.get(
  '/disbursements',
  asyncRoute(async (req, res) => {
    const year = Number.parseInt(String(req.query.year || ''), 10) || null;
    const month = Number.parseInt(String(req.query.month || ''), 10) || null;
    const orphanId = Number.parseInt(String(req.query.orphanId || ''), 10) || null;
    res.json({ disbursements: await listDisbursements({ year, month, orphanId }) });
  }),
);

router.post(
  '/disbursements',
  singleFile('proof'),
  asyncRoute(async (req, res) => {
    const b = req.body || {};
    const proofUrl = await storeUpload(req);
    const d = await createDisbursement({
      orphanId: Number.parseInt(String(b.orphanId || ''), 10),
      year: b.year,
      month: b.month,
      amount: b.amount,
      currency: b.currency,
      receivedOn: b.receivedOn,
      note: b.note,
      proofUrl,
      userId: req.user.id,
    });
    res.status(201).json({ disbursement: d, message: `Saved: ${d.childCode} received ${d.period}` });
  }),
);

router.delete(
  '/disbursements/:id',
  asyncRoute(async (req, res) => {
    await deleteDisbursement(req.params.id, { userId: req.user.id, isAdmin: req.user.role === 'admin' });
    res.json({ ok: true });
  }),
);

export default router;
