import { query } from '../db/index.js';

/** Tidy a list name ("  list  3 " → "list 3"); empty → null. */
export const cleanListName = (name) => {
  const n = String(name ?? '').replace(/\s+/g, ' ').trim();
  return n || null;
};

/** Make sure a list record exists, so uploads and the editor can name a new list. */
export async function ensureOrphanList(name, kind = 'orphan') {
  const n = cleanListName(name);
  if (!n) return null;
  await query('INSERT INTO orphan_lists (kind, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
    kind === 'student' ? 'student' : 'orphan',
    n,
  ]);
  return n;
}
