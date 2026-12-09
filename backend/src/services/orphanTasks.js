/**
 * Tasks the team gives a child (letters for the sponsor, school results, photos …).
 *
 *   admin   → gives a task to one child, several children, or a whole list
 *   orphan  → sees open tasks in the app and answers with a note + photo/PDF
 *   admin   → approves the answer (or sends it back with a note)
 *   donor   → sees approved answers marked "share with sponsor" under that child
 */
import { query, queryOne } from '../db/index.js';

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

const clean = (v) => {
  const s = String(v ?? '').trim();
  return s || null;
};
const dateOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
const iso = (d) => (d ? new Date(d).toISOString() : null);

const SELECT = `
  SELECT t.*, o.code AS child_code, COALESCE(o.name_en, o.name_ar, o.code) AS child_name, o.list_name,
         o.photo_url, o.poster_url, r.full_name AS reviewed_by_name
    FROM orphan_tasks t
    JOIN orphans o ON o.id = t.orphan_id
    LEFT JOIN users r ON r.id = t.reviewed_by
`;

export function taskDto(r) {
  return {
    id: String(r.id),
    orphanId: String(r.orphan_id),
    childCode: r.child_code ?? null,
    childName: r.child_name ?? null,
    listName: (r.list_name || '').trim() || null,
    photoUrl: r.photo_url || r.poster_url || null,
    title: r.title,
    details: r.details,
    dueDate: dateOnly(r.due_date),
    shareWithSponsor: r.share_with_sponsor,
    status: r.status,
    answerText: r.answer_text,
    answerUrl: r.answer_url,
    submittedAt: iso(r.submitted_at),
    adminNote: r.admin_note,
    reviewedBy: r.reviewed_by_name ?? null,
    reviewedAt: iso(r.reviewed_at),
    createdAt: iso(r.created_at),
  };
}

/** Admin: give a task to children (by id) and/or every child in a list. Returns how many were made. */
export async function createTasks({ orphanIds = [], codes = [], list = null, title, details, dueDate, shareWithSponsor = true, userId }) {
  const t = clean(title);
  if (!t) throw fail(422, 'Write what the child should do');
  const due = clean(dueDate);
  if (due && Number.isNaN(new Date(due).getTime())) throw fail(422, 'Due date is not valid');
  const ids = (Array.isArray(orphanIds) ? orphanIds : []).map((x) => Number.parseInt(String(x), 10)).filter(Number.isFinite);
  // Codes may be typed as "OR575, or 140" — normalise to OR575, OR140.
  const wanted = (Array.isArray(codes) ? codes : String(codes || '').split(/[,;\n]+/))
    .map((c) => String(c).toUpperCase().replace(/\s+/g, ''))
    .filter(Boolean);
  const params = [ids, wanted];
  let where = '(id = ANY($1::bigint[]) OR upper(code) = ANY($2::text[]))';
  if (clean(list)) {
    params.push(clean(list));
    where = `(${where} OR (record_kind = 'orphan' AND lower(trim(list_name)) = lower($3)))`;
  }
  const kids = await query(`SELECT id, upper(code) AS code FROM orphans WHERE ${where}`, params);
  const found = new Set(kids.map((k) => k.code));
  const missing = wanted.filter((c) => !found.has(c));
  if (missing.length) throw fail(422, `No child with code ${missing.join(', ')}`);
  if (!kids.length) throw fail(422, 'Choose at least one child or a list');
  await query(
    `INSERT INTO orphan_tasks (orphan_id, title, details, due_date, share_with_sponsor, created_by)
     SELECT unnest($1::bigint[]), $2, $3, $4, $5, $6`,
    [kids.map((k) => k.id), t, clean(details), due, shareWithSponsor !== false && shareWithSponsor !== 'false', userId || null],
  );
  return { created: kids.length, message: `Task given to ${kids.length} child${kids.length === 1 ? '' : 'ren'}` };
}

/** Admin list, newest first. */
export async function listTasks({ status, q, list, orphanId } = {}) {
  const where = [];
  const params = [];
  if (status) {
    params.push(status);
    where.push(`t.status = $${params.length}`);
  }
  if (orphanId) {
    params.push(orphanId);
    where.push(`t.orphan_id = $${params.length}`);
  }
  if (clean(list)) {
    params.push(clean(list));
    where.push(`lower(trim(o.list_name)) = lower($${params.length})`);
  }
  if (clean(q)) {
    params.push(`%${clean(q).replace(/[%_]/g, '')}%`);
    where.push(`(o.code ILIKE $${params.length} OR o.name_en ILIKE $${params.length} OR o.name_ar ILIKE $${params.length} OR t.title ILIKE $${params.length})`);
  }
  const rows = await query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY (t.status = 'submitted') DESC, t.created_at DESC, t.id DESC LIMIT 500`,
    params,
  );
  const counts = await queryOne(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'open')::int AS open,
            count(*) FILTER (WHERE status = 'submitted')::int AS submitted,
            count(*) FILTER (WHERE status = 'approved')::int AS approved,
            count(*) FILTER (WHERE status = 'returned')::int AS returned
       FROM orphan_tasks`,
  );
  return { counts, tasks: rows.map(taskDto) };
}

/** Admin: approve, or send back with a note so the child can answer again. */
export async function reviewTask(id, { status, adminNote, shareWithSponsor }, userId) {
  if (!['approved', 'returned'].includes(status)) throw fail(422, 'Choose approve or send back');
  const t = await queryOne('SELECT * FROM orphan_tasks WHERE id = $1', [id]);
  if (!t) throw fail(404, 'Task not found');
  if (status === 'approved' && !t.answer_text && !t.answer_url) throw fail(422, 'The child has not answered yet');
  if (status === 'returned' && !clean(adminNote)) throw fail(422, 'Write what the child should change');
  await query(
    `UPDATE orphan_tasks SET status = $1, admin_note = $2, reviewed_by = $3, reviewed_at = now(),
            share_with_sponsor = COALESCE($4, share_with_sponsor)
      WHERE id = $5`,
    [status, clean(adminNote), userId || null, typeof shareWithSponsor === 'boolean' ? shareWithSponsor : null, id],
  );
  return taskDto(await queryOne(`${SELECT} WHERE t.id = $1`, [id]));
}

export async function deleteTask(id) {
  const r = await queryOne('DELETE FROM orphan_tasks WHERE id = $1 RETURNING id', [id]);
  if (!r) throw fail(404, 'Task not found');
  return { ok: true };
}

/** Orphan: their tasks — still to do first. */
export async function orphanTasks(orphanId) {
  const rows = await query(
    `${SELECT} WHERE t.orphan_id = $1
      ORDER BY (t.status IN ('open', 'returned')) DESC, t.due_date NULLS LAST, t.created_at DESC`,
    [orphanId],
  );
  return { tasks: rows.map(taskDto) };
}

/** Orphan: answer a task (note and/or one photo/PDF). Approved tasks are closed. */
export async function answerTask(orphanId, id, { text, url }) {
  if (!/^\d+$/.test(String(id))) throw fail(404, 'Task not found');
  const t =await queryOne('SELECT * FROM orphan_tasks WHERE id = $1 AND orphan_id = $2', [id, orphanId]);
  if (!t) throw fail(404, 'Task not found');
  if (t.status === 'approved') throw fail(409, 'This task is already approved');
  if (!clean(text) && !url) throw fail(422, 'Write an answer or attach a photo');
  await query(
    `UPDATE orphan_tasks SET status = 'submitted', answer_text = $1, answer_url = COALESCE($2, answer_url), submitted_at = now()
      WHERE id = $3`,
    [clean(text), url || null, id],
  );
  return taskDto(await queryOne(`${SELECT} WHERE t.id = $1`, [id]));
}

/** Sponsor: approved answers from one child, shared with the sponsor. */
export async function sponsorUpdates(orphanId) {
  const rows = await query(
    `${SELECT} WHERE t.orphan_id = $1 AND t.status = 'approved' AND t.share_with_sponsor
      ORDER BY t.reviewed_at DESC NULLS LAST LIMIT 20`,
    [orphanId],
  );
  return rows.map((r) => {
    const d = taskDto(r);
    return { id: d.id, title: d.title, text: d.answerText, url: d.answerUrl, date: d.submittedAt };
  });
}

/** What the orphan may know about their sponsor (decision 8): first name and city only — never phone or email. */
export async function sponsorForOrphan(orphanId) {
  const r = await queryOne(
    `SELECT ks.name, ks.area FROM orphans o JOIN kafalat_sponsors ks ON ks.code = o.roster_sponsor_code
      WHERE o.id = $1 AND ks.code NOT ILIKE 'N/A' AND ks.name NOT ILIKE 'no sponsor%'`,
    [orphanId],
  );
  if (!r?.name) return null;
  const first = String(r.name).trim().split(/\s+/)[0];
  if (!first || /^(n\/?a|none|no)$/i.test(first)) return null;
  return { firstName: first, city: clean(r.area) };
}
