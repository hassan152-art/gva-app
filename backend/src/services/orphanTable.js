/**
 * Orphan Table — one row per child with everything the team asks about:
 * the child, its list, its organization, its sponsor, and its money
 * (this month's invoice, arrears, paid this year, last payment, and the last
 * time the Gaza team recorded that the child received money).
 *
 * The full payment history of a child is the existing kafalat profile
 * (GET /admin/kafalat/orphans/:id); the table opens it inline.
 */
import { query } from '../db/index.js';
import { ALL_DONATIONS_SQL, KAFALAT, MONTH_NAMES, usd } from './kafalat.js';

const PAID_RATIO = KAFALAT.paidMinPkr / KAFALAT.monthlyPkr;

/** Paid per child-month (multi-month donations split evenly), like the invoices page. */
const PAID_SQL = `
  SELECT a.orphan_id, a.year, m.month,
         sum(a.amount_pkr::numeric / greatest(cardinality(a.months), 1))::int AS paid
    FROM (${ALL_DONATIONS_SQL}) a
    CROSS JOIN LATERAL unnest(a.months) AS m(month)
   WHERE a.status <> 'rejected' AND a.orphan_id IS NOT NULL
   GROUP BY 1, 2, 3`;

const iso = (d) => (d ? new Date(d).toISOString() : null);
const dateOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

function ageFrom(dob, age) {
  if (age != null) return age;
  if (!dob) return null;
  const d = new Date(dob);
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) a -= 1;
  return a >= 0 ? a : null;
}

export async function orphanTable({ kind = 'orphan', list = '', q = '', status = '', year, month, page = 1, pageSize = 50 }) {
  const params = [kind === 'student' ? 'student' : 'orphan', year, month];
  const where = ['o.record_kind = $1'];
  if (list === '__none__') where.push("NULLIF(trim(o.list_name), '') IS NULL");
  else if (list) {
    params.push(list);
    where.push(`lower(trim(o.list_name)) = lower($${params.length})`);
  }
  if (q) {
    params.push(`%${String(q).trim().replace(/[%_]/g, '')}%`);
    const p = `$${params.length}`;
    where.push(`(o.code ILIKE ${p} OR o.name_en ILIKE ${p} OR o.name_ar ILIKE ${p} OR o.guardian_name_en ILIKE ${p}
                 OR o.guardian_name_ar ILIKE ${p} OR o.orphan_id_number ILIKE ${p} OR o.roster_sponsor_code ILIKE ${p}
                 OR ks.name ILIKE ${p} OR ks.phone ILIKE ${p} OR o.partner_org ILIKE ${p})`);
  }

  // Money per child, computed once.
  const money = `
    WITH paid AS (${PAID_SQL}),
    inv AS (
      SELECT i.orphan_id, i.year, i.month, greatest(0, i.amount_pkr - i.discount_pkr) AS net,
             COALESCE(p.paid, 0) AS paid
        FROM kafalat_invoices i
        LEFT JOIN paid p ON p.orphan_id = i.orphan_id AND p.year = i.year AND p.month = i.month
    ),
    due AS (
      SELECT orphan_id,
             sum(CASE WHEN net > 0 AND paid < round(net * ${PAID_RATIO}) THEN net - paid ELSE 0 END)::int AS balance,
             count(*) FILTER (WHERE net > 0 AND paid < round(net * ${PAID_RATIO})
                               AND (year * 12 + month) < ($2 * 12 + $3))::int AS months_behind
        FROM inv GROUP BY 1
    ),
    year_paid AS (
      SELECT orphan_id, sum(paid)::int AS paid_year FROM paid WHERE year = $2 GROUP BY 1
    ),
    last_paid AS (
      SELECT a.orphan_id, max(a.submitted_at) AS at
        FROM (${ALL_DONATIONS_SQL}) a WHERE a.status <> 'rejected' AND a.orphan_id IS NOT NULL GROUP BY 1
    ),
    handed AS (
      SELECT DISTINCT ON (orphan_id) orphan_id, year, month, received_on, amount, currency
        FROM orphan_disbursements ORDER BY orphan_id, year DESC, month DESC, created_at DESC
    )`;

  const base = `
      FROM orphans o
      LEFT JOIN kafalat_sponsors ks ON ks.code = o.roster_sponsor_code
      -- one organization per child, even if the same name was saved more than once
      LEFT JOIN LATERAL (
        SELECT * FROM organizations x WHERE lower(x.name) = lower(trim(o.partner_org)) ORDER BY x.id LIMIT 1
      ) org ON true
      LEFT JOIN inv cur ON cur.orphan_id = o.id AND cur.year = $2 AND cur.month = $3
      LEFT JOIN due ON due.orphan_id = o.id
      LEFT JOIN year_paid yp ON yp.orphan_id = o.id
      LEFT JOIN last_paid lp ON lp.orphan_id = o.id
      LEFT JOIN handed h ON h.orphan_id = o.id
      LEFT JOIN users ou ON ou.orphan_id = o.id AND ou.role = 'orphan'
     WHERE ${where.join(' AND ')}`;

  const monthState = `CASE
      WHEN cur.orphan_id IS NULL THEN 'none'
      WHEN cur.net = 0 OR cur.paid >= round(cur.net * ${PAID_RATIO}) THEN 'paid'
      WHEN cur.paid > 0 THEN 'partial'
      ELSE 'unpaid' END`;
  const statusWhere =
    status === 'paid' ? `AND ${monthState} = 'paid'`
    : status === 'unpaid' ? `AND ${monthState} IN ('unpaid', 'partial')`
    : status === 'arrears' ? 'AND COALESCE(due.months_behind, 0) > 0'
    : status === 'waiting' ? 'AND o.roster_sponsor_code IS NULL'
    : '';

  const size = Math.min(200, Math.max(1, pageSize));
  const pg = Math.max(1, page);
  const [{ total }] = await query(`${money} SELECT count(*)::int AS total ${base} ${statusWhere}`, params);
  const rows = await query(
    `${money}
     SELECT o.*, ks.code AS sp_code, ks.name AS sp_name, ks.phone AS sp_phone, ks.email AS sp_email,
            ks.area AS sp_area, ks.added_on AS sp_since, ks.status AS sp_status,
            org.id AS org_id, org.name AS org_name, org.phone AS org_phone, org.email AS org_email,
            org.address AS org_address, org.org_type,
            cur.net AS cur_net, cur.paid AS cur_paid, ${monthState} AS cur_state,
            COALESCE(due.balance, 0) AS balance, COALESCE(due.months_behind, 0) AS months_behind,
            COALESCE(yp.paid_year, 0) AS paid_year, lp.at AS last_paid_at,
            h.year AS h_year, h.month AS h_month, h.received_on AS h_on, h.amount AS h_amount, h.currency AS h_currency,
            ou.id AS login_user_id, ou.pin_set_at
       ${base} ${statusWhere}
      ORDER BY NULLIF(trim(o.list_name), '') IS NULL,
               NULLIF(regexp_replace(COALESCE(o.list_name, ''), '\\D', '', 'g'), '')::numeric NULLS LAST,
               NULLIF(regexp_replace(o.code, '\\D', '', 'g'), '')::int NULLS LAST, o.id
      LIMIT ${size} OFFSET ${(pg - 1) * size}`,
    params,
  );

  return {
    year,
    month,
    monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
    page: pg,
    pageSize: size,
    total,
    pages: Math.max(1, Math.ceil(total / size)),
    rows: rows.map((r) => ({
      id: String(r.id),
      code: r.code,
      externalId: r.roster_external_id ?? r.external_id ?? null,
      nameEn: r.name_en,
      nameAr: r.name_ar,
      guardianNameEn: r.guardian_name_en,
      guardianNameAr: r.guardian_name_ar,
      orphanIdNumber: r.orphan_id_number,
      guardianIdNumber: r.guardian_id_number,
      dateOfBirth: dateOnly(r.date_of_birth),
      age: ageFrom(r.date_of_birth, r.age),
      sex: r.sex,
      location: r.location,
      whatsapp: r.whatsapp,
      photoUrl: r.photo_url || r.poster_url || null,
      listName: (r.list_name || '').trim() || null,
      monthlyAmountPkr: r.monthly_amount_pkr,
      organization: r.partner_org
        ? {
            id: r.org_id ? String(r.org_id) : null,
            name: r.org_name || r.partner_org,
            type: r.org_type || null,
            phone: r.org_phone || null,
            email: r.org_email || null,
            address: r.org_address || null,
          }
        : null,
      sponsor: r.sp_code
        ? {
            code: r.sp_code,
            name: r.sp_name,
            phone: r.sp_phone,
            email: r.sp_email,
            area: r.sp_area,
            since: dateOnly(r.sp_since),
            status: r.sp_status,
          }
        : null,
      money: {
        month: { state: r.cur_state, netPkr: r.cur_net ?? null, paidPkr: r.cur_paid ?? 0 },
        balancePkr: r.balance,
        balanceUsd: usd(r.balance),
        monthsBehind: r.months_behind,
        paidThisYearPkr: r.paid_year,
        lastPaidAt: iso(r.last_paid_at),
      },
      lastReceived: r.h_year
        ? {
            period: `${MONTH_NAMES[r.h_month - 1].slice(0, 3)} ${r.h_year}`,
            receivedOn: dateOnly(r.h_on),
            amount: r.h_amount != null ? Number(r.h_amount) : null,
            currency: r.h_currency,
          }
        : null,
      orphanLogin: r.login_user_id ? { pinSetAt: iso(r.pin_set_at) } : null,
    })),
  };
}
