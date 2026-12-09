/**
 * Receiving proof from the Gaza team: "this child received this month's money"
 * with a photo. The orphan sees these in their app, so when a child says the
 * money did not arrive, everyone can see the same record and photo.
 */
import { query, queryOne } from '../db/index.js';
import { KAFALAT, MONTH_NAMES } from './kafalat.js';

const CURRENCIES = new Set(['USD', 'ILS', 'PKR', 'EUR']);
const PAID_RATIO = KAFALAT.paidMinPkr / KAFALAT.monthlyPkr;

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

const dateOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

export function disbursementDto(r) {
  return {
    id: String(r.id),
    orphanId: String(r.orphan_id),
    childCode: r.child_code ?? null,
    childName: r.child_name ?? null,
    year: r.year,
    month: r.month,
    period: `${MONTH_NAMES[r.month - 1]} ${r.year}`,
    amount: r.amount != null ? Number(r.amount) : null,
    currency: r.currency,
    receivedOn: dateOnly(r.received_on),
    proofUrl: r.proof_url,
    note: r.note,
    uploadedBy: r.uploaded_by_name ?? null,
    uploadedById: r.uploaded_by ? String(r.uploaded_by) : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
  };
}

const SELECT = `
  SELECT d.*, o.code AS child_code, COALESCE(o.name_en, o.name_ar, o.code) AS child_name, u.full_name AS uploaded_by_name
    FROM orphan_disbursements d
    JOIN orphans o ON o.id = d.orphan_id
    LEFT JOIN users u ON u.id = d.uploaded_by`;

export async function listDisbursements({ orphanId, year, month, uploadedBy } = {}) {
  const where = [];
  const params = [];
  const add = (sql, v) => {
    params.push(v);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (orphanId) add('d.orphan_id = ?', orphanId);
  if (year) add('d.year = ?', year);
  if (month) add('d.month = ?', month);
  if (uploadedBy) add('d.uploaded_by = ?', uploadedBy);
  const rows = await query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY d.year DESC, d.month DESC, d.created_at DESC LIMIT 500`,
    params,
  );
  return rows.map(disbursementDto);
}

export async function createDisbursement({ orphanId, year, month, amount, currency, receivedOn, note, proofUrl, userId }) {
  const y = Number.parseInt(String(year), 10);
  const m = Number.parseInt(String(month), 10);
  if (!Number.isInteger(y) || y < 2020 || y > 2100) throw fail(422, 'Choose the year');
  if (!Number.isInteger(m) || m < 1 || m > 12) throw fail(422, 'Choose the month');
  if (!proofUrl) throw fail(422, 'Attach a photo of the child receiving the money (or the signed receipt)');
  const child = await queryOne("SELECT id FROM orphans WHERE id = $1 AND record_kind = 'orphan'", [orphanId]);
  if (!child) throw fail(404, 'Child not found');
  const amt = amount === '' || amount == null ? null : Number(amount);
  if (amt !== null && (!Number.isFinite(amt) || amt < 0)) throw fail(422, 'Amount is not valid');
  const cur = String(currency || 'USD').toUpperCase();
  if (!CURRENCIES.has(cur)) throw fail(422, 'Currency must be USD, ILS, PKR or EUR');
  const row = await queryOne(
    `INSERT INTO orphan_disbursements (orphan_id, year, month, amount, currency, received_on, proof_url, note, uploaded_by)
     VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7,$8,$9) RETURNING id`,
    [child.id, y, m, amt, cur, receivedOn || null, proofUrl, String(note || '').trim() || null, userId || null],
  );
  return (await query(`${SELECT} WHERE d.id = $1`, [row.id])).map(disbursementDto)[0];
}

/** Gaza team may remove their own upload on the same day; admins any time. */
export async function deleteDisbursement(id, { userId, isAdmin }) {
  const d = await queryOne('SELECT * FROM orphan_disbursements WHERE id = $1', [id]);
  if (!d) throw fail(404, 'Not found');
  const sameDay = new Date(d.created_at).toDateString() === new Date().toDateString();
  if (!isAdmin && (String(d.uploaded_by) !== String(userId) || !sameDay)) {
    throw fail(403, 'Only the same day, and only your own upload, can be removed. Ask the admin.');
  }
  await query('DELETE FROM orphan_disbursements WHERE id = $1', [id]);
}

/**
 * Children the Gaza team hands money to, for one month: sponsored children
 * with whether the sponsor's money for that month is in, and whether a
 * receiving proof was already uploaded.
 */
/** Days allowed between the sponsor's money coming in and the hand-over photo (decision 6). */
export const HANDOVER_DAYS = 10;

export async function gazaMonthList({ year, month, q, list, only }) {
  const params = [year, month];
  const where = ["o.record_kind = 'orphan'", 'o.roster_sponsor_code IS NOT NULL'];
  if (q) {
    params.push(`%${String(q).trim().replace(/[%_]/g, '')}%`);
    where.push(`(o.code ILIKE $${params.length} OR o.name_en ILIKE $${params.length} OR o.name_ar ILIKE $${params.length}
                 OR o.guardian_name_ar ILIKE $${params.length} OR o.guardian_name_en ILIKE $${params.length})`);
  }
  if (list) {
    params.push(list);
    where.push(`lower(trim(o.list_name)) = lower($${params.length})`);
  }
  const rows = await query(
    `SELECT o.id, o.code, o.name_en, o.name_ar, o.guardian_name_ar, o.guardian_name_en, o.location, o.whatsapp,
            o.photo_url, o.poster_url, o.list_name,
            i.amount_pkr - i.discount_pkr AS net,
            (SELECT COALESCE(sum(a.amount_pkr::numeric / greatest(cardinality(a.months), 1)), 0)::int
               FROM kafalat_donations a
              WHERE a.orphan_id = o.id AND a.status <> 'rejected' AND a.year = $1 AND $2 = ANY(a.months)) AS paid,
            (SELECT max(a.submitted_at) FROM kafalat_donations a
              WHERE a.orphan_id = o.id AND a.status <> 'rejected' AND a.year = $1 AND $2 = ANY(a.months)) AS paid_at,
            (SELECT count(*)::int FROM orphan_disbursements d WHERE d.orphan_id = o.id AND d.year = $1 AND d.month = $2) AS proofs
       FROM orphans o
       LEFT JOIN kafalat_invoices i ON i.orphan_id = o.id AND i.year = $1 AND i.month = $2
      WHERE ${where.join(' AND ')}
      ORDER BY NULLIF(regexp_replace(COALESCE(o.list_name, ''), '\\D', '', 'g'), '')::numeric NULLS LAST,
               NULLIF(regexp_replace(o.code, '\\D', '', 'g'), '')::int NULLS LAST`,
    params,
  );
  const children = rows.map((r) => {
    const net = r.net ?? KAFALAT.monthlyPkr;
    const sponsorPaid = r.paid >= Math.round(net * PAID_RATIO) ? 'paid' : r.paid > 0 ? 'partial' : 'unpaid';
    const handedOver = r.proofs > 0;
    // Decision 6: hand over within HANDOVER_DAYS of the sponsor's money coming in.
    const daysWaiting = sponsorPaid === 'paid' && !handedOver && r.paid_at ? Math.max(0, Math.floor((Date.now() - new Date(r.paid_at).getTime()) / 86400000)) : null;
    return {
      id: String(r.id),
      code: r.code,
      name: r.name_en || r.name_ar || r.code,
      nameAr: r.name_ar,
      guardian: r.guardian_name_ar || r.guardian_name_en || null,
      location: r.location,
      phone: r.whatsapp,
      photoUrl: r.photo_url || r.poster_url || null,
      listName: (r.list_name || '').trim() || null,
      sponsorPaid,
      handedOver,
      daysWaiting,
      late: daysWaiting != null && daysWaiting > HANDOVER_DAYS,
    };
  });
  const READY = { paid: 0, partial: 1, unpaid: 2 };
  const filtered =
    only === 'todo'
      ? // late ones first, then money already in from the sponsor (ready to hand over)
        children
          .filter((c) => !c.handedOver)
          .sort((a, b) => Number(b.late) - Number(a.late) || READY[a.sponsorPaid] - READY[b.sponsorPaid] || (b.daysWaiting ?? -1) - (a.daysWaiting ?? -1))
      : only === 'done'
        ? children.filter((c) => c.handedOver)
        : children;
  return {
    year,
    month,
    monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
    counts: {
      total: children.length,
      handedOver: children.filter((c) => c.handedOver).length,
      sponsorPaid: children.filter((c) => c.sponsorPaid === 'paid').length,
      late: children.filter((c) => c.late).length,
    },
    handoverDays: HANDOVER_DAYS,
    children: filtered,
  };
}

/** What the orphan sees: every month from the sponsorship start, money in and money handed over. */
export async function orphanStatement(orphanId) {
  const o = await queryOne('SELECT * FROM orphans WHERE id = $1', [orphanId]);
  if (!o) throw fail(404, 'Child not found');
  const handed = await listDisbursements({ orphanId });
  const invoices = await query(
    `SELECT i.year, i.month, greatest(0, i.amount_pkr - i.discount_pkr) AS net,
            (SELECT COALESCE(sum(a.amount_pkr::numeric / greatest(cardinality(a.months), 1)), 0)::int
               FROM kafalat_donations a
              WHERE a.orphan_id = i.orphan_id AND a.status <> 'rejected' AND a.year = i.year AND i.month = ANY(a.months)) AS paid
       FROM kafalat_invoices i WHERE i.orphan_id = $1`,
    [orphanId],
  );
  const key = (y, m) => y * 12 + m - 1;
  const months = new Map();
  for (const i of invoices) {
    months.set(key(i.year, i.month), {
      year: i.year,
      month: i.month,
      sponsorPaid: i.paid >= Math.round(i.net * PAID_RATIO) ? 'paid' : i.paid > 0 ? 'partial' : 'unpaid',
      received: [],
    });
  }
  for (const d of handed) {
    const k = key(d.year, d.month);
    if (!months.has(k)) months.set(k, { year: d.year, month: d.month, sponsorPaid: null, received: [] });
    months.get(k).received.push(d);
  }
  const list = [...months.values()]
    .sort((a, b) => key(b.year, b.month) - key(a.year, a.month))
    .map((m) => ({
      ...m,
      period: `${MONTH_NAMES[m.month - 1]} ${m.year}`,
      // what the child should read for that month
      status: m.received.length ? 'received' : m.sponsorPaid === 'paid' ? 'on_the_way' : 'not_yet',
    }));
  return {
    child: {
      id: String(o.id),
      code: o.code,
      name: o.name_en || o.name_ar || o.code,
      nameAr: o.name_ar,
      photoUrl: o.photo_url || o.poster_url || null,
      location: o.location,
      sponsored: Boolean(o.roster_sponsor_code),
    },
    totals: {
      monthsReceived: list.filter((m) => m.status === 'received').length,
      onTheWay: list.filter((m) => m.status === 'on_the_way').length,
    },
    months: list,
  };
}
