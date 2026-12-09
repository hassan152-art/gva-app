import { apiRequest } from '@/lib/api';

/** A task the team gave a child (letter for the sponsor, school result, photo …). */
export type OrphanTask = {
  id: string;
  orphanId: string;
  childCode: string | null;
  childName: string | null;
  listName: string | null;
  photoUrl: string | null;
  title: string;
  details: string | null;
  dueDate: string | null;
  shareWithSponsor: boolean;
  status: 'open' | 'submitted' | 'approved' | 'returned';
  answerText: string | null;
  answerUrl: string | null;
  submittedAt: string | null;
  adminNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string | null;
};

export type TaskCounts = { total: number; open: number; submitted: number; approved: number; returned: number };

export function listTasks(params: { status?: string; q?: string; list?: string } = {}): Promise<{ counts: TaskCounts; tasks: OrphanTask[] }> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.q) qs.set('q', params.q);
  if (params.list) qs.set('list', params.list);
  return apiRequest(`/admin/tasks?${qs.toString()}`);
}

export function createTasks(body: {
  codes?: string;
  list?: string;
  title: string;
  details?: string;
  dueDate?: string;
  shareWithSponsor: boolean;
}): Promise<{ created: number; message: string }> {
  return apiRequest('/admin/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

export function reviewTask(id: string, body: { status: 'approved' | 'returned'; adminNote?: string }): Promise<OrphanTask> {
  return apiRequest(`/admin/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function deleteTask(id: string): Promise<{ ok: true }> {
  return apiRequest(`/admin/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
